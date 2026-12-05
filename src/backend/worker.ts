import {randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {Store,hash,type Actor} from './store.ts';
import {act,addSeat,advance,lobby,seat,view,type Action,type Match} from './match.ts';
import {RULES,GameError,requireGame,shortText,type Capacity,type Mode} from './rules.ts';
import {buildDeck,categoryAvailability,loadSnapshot,DataError} from '../data/index.ts';
import {weeklyRoute,runWeekly,initWeekly} from './weekly.ts';
import type {PrivyEnv} from '../identity/privy.ts';

export interface Env extends PrivyEnv {JUDGE_DEMO_ENABLED?:string;ARENA:DurableObjectNamespace;DB:D1Database;PUBLIC_ORIGIN:string;COINGECKO_PRO_API_KEY?:string;COINGECKO_MODE?:string;KNOWFIVE_ADMIN_TOKEN?:string}
const json=(value:unknown,status=200,headers?:Record<string,string>)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers}});
const stub=(env:Env)=>env.ARENA.get(env.ARENA.idFromName('arena-v1'));
export default {
  fetch(req:Request,env:Env){return stub(env).fetch(req);},
  async scheduled(_event:ScheduledController,env:Env){const failed:string[]=[];for(const c of categoryAvailability(env).filter(c=>c.supported)){const res=await stub(env).fetch('https://internal/scheduled?category='+c.id);if(!res.ok)failed.push(c.id)}if(failed.length)throw new Error('Weekly snapshot unavailable for '+failed.join(', '));}
};
const tokenOf=(req:Request)=>req.headers.get('cookie')?.match(/(?:^|;\s*)kf_session=([a-f0-9]{64})(?:;|$)/)?.[1]??'';
const publicUser=(a:Actor,store:Store)=>({id:a.id,name:a.name,guest:!!a.guest,balance:store.balance(a.id)});
async function body(req:Request):Promise<Record<string,any>>{
  requireGame(req.headers.get('content-type')?.split(';')[0]==='application/json','JSON required.',415);
  const reader=req.body?.getReader();requireGame(reader,'Missing request body.');const decoder=new TextDecoder();let n=0,data='';
  for(;;){const part=await reader.read();if(part.done)break;n+=part.value.length;if(n>72_000){await reader.cancel();throw new GameError('Request too large.',413);}data+=decoder.decode(part.value,{stream:true});}
  try{const obj=JSON.parse(data+decoder.decode());requireGame(obj&&typeof obj==='object'&&!Array.isArray(obj),'Invalid JSON.');return obj;}catch{throw new GameError('Invalid JSON.');}
}
export class Arena {
  ctx:DurableObjectState;env:Env;store:Store;
  constructor(ctx:DurableObjectState,env:Env){this.ctx=ctx;this.env=env;this.store=new Store(ctx.storage.sql);initWeekly(this.store);}
  tx<T>(fn:()=>T){return this.ctx.storage.transactionSync(fn);}
  sync(code:string){for(const ws of this.ctx.getWebSockets(code))try{ws.send('{"type":"sync"}');}catch{/* closed peer */}}
  async schedule(){const due=this.store.one<{t:number|null}>('SELECT MIN(deadline) t FROM rooms WHERE deadline>0')?.t;if(due)await this.ctx.storage.setAlarm(due);}
  async alarm(){const now=Date.now();for(const r of this.store.rows<{code:string}>('SELECT code FROM rooms WHERE deadline>0 AND deadline<=? LIMIT 25',now)){this.tick(r.code,now);}await this.schedule();}
  tick(code:string,now:number){const m=this.store.room(code);if(m.deadline&&m.deadline<=now){this.tx(()=>{advance(m,now,this.store);this.store.save(m);});this.sync(code);}return m;}
  webSocketMessage(ws:WebSocket,_message:string|ArrayBuffer){ws.close(1008,'Use the room action endpoint.');}
  webSocketClose(ws:WebSocket,code:number){try{ws.close(code===1000?1000:1001);}catch{}}
  async fetch(req:Request):Promise<Response>{
    try{return await this.route(req);}catch(e){return json({error:e instanceof GameError||e instanceof DataError?e.message:'The game service could not complete that request.'},e instanceof GameError?e.status:e instanceof DataError?503:500);}
  }
  async route(req:Request):Promise<Response>{
    const url=new URL(req.url),p=url.pathname,store=this.store,now=Date.now(),post=req.method==='POST';
    if(url.hostname==='internal'&&p==='/scheduled'){await runWeekly(store,this.env,fn=>this.tx(fn),now,url.searchParams.get('category')??undefined);store.sql.exec('DELETE FROM sessions WHERE expires<=?',now);return json({ok:true});}
    requireGame(p.startsWith('/api/'),'Unknown route.',404);
    requireGame(post||req.method==='GET','Method unavailable.',405);
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(!local)requireGame(url.origin===this.env.PUBLIC_ORIGIN,'Unknown application origin.',403);
    if(post||req.headers.get('upgrade'))requireGame(req.headers.get('origin')===url.origin,'Use the application origin.',403);
    const ip=hash(req.headers.get('CF-Connecting-IP')??'loopback');if(post)store.limited('write:'+ip,Math.floor(now/60000),180);
    const b=post?await body(req):{},token=tokenOf(req),actor=token?store.authenticate(token,now):undefined;
    const session=(a?:Actor)=>({user:a?publicUser(a,store):null,activeRoom:a?store.active(a.id):null});
    const cookie=(v:string,ttl:number)=>'kf_session='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+Math.max(0,Math.floor(ttl/1000))+(local?'':'; Secure');
    if(p==='/api/meta'&&!post)return json({categories:categoryAvailability(this.env),privyAppId:this.env.PRIVY_APP_ID??'',publicRooms:store.one<{n:number}>("SELECT COUNT(*) n FROM rooms WHERE mode='public' AND phase='WAITING' AND deadline>?",now)!.n,rules:RULES});
    if(p.startsWith('/api/identity/'))return (await import('./identity.ts')).identity(p,post,b,actor,store,this.env);
    if(p==='/api/bootstrap'&&!post)return json({session:session(actor),meta:{categories:categoryAvailability(this.env),privyAppId:this.env.PRIVY_APP_ID??'',rules:RULES}});
    if(p==='/api/me'&&!post)return json(session(actor));
    if(p==='/api/guest'&&post){
      if(actor)return json(session(actor));
      store.limited('signup:'+ip,Math.floor(now/3600000),24);
      return this.tx(()=>{const a=store.actor(b.name?shortText(b.name,28,'a name'):'Scout '+randomInt(1000,10000));return json(session(a),201,{'Set-Cookie':cookie(store.session(a.id,now+RULES.guestSessionMs),RULES.guestSessionMs)});});
    }
    if(p==='/api/auth/privy'&&post){
      requireGame(this.env.PRIVY_APP_ID,'Registration is unavailable.',503);
      const {verifyAccessToken,syncVerifiedWallet}=await import('../identity/privy.ts');
      const verified=await verifyAccessToken(b.token,this.env).catch(()=>{throw new GameError('Sign in again to continue.',401);});
      requireGame(!actor?.guest||!store.active(actor.id),'Finish or leave your guest room before registering.',409);
      const ttl=Math.min(RULES.registeredSessionMs,verified.expiresAt*1000-now);requireGame(ttl>0,'Sign in again.',401);
      const a=this.tx(()=>store.actor('Agent '+randomInt(1000,10000),verified.did));
      if(b.identityToken)await syncVerifiedWallet(this.env,a.id,verified.did,b.identityToken).catch(()=>undefined);
      if(token)store.sql.exec('DELETE FROM sessions WHERE token=?',hash(token));
      return json(session(a),200,{'Set-Cookie':cookie(store.session(a.id,now+ttl),ttl)});
    }
    if(p==='/api/auth/wallet'&&post){
      requireGame(actor&&!actor.guest&&typeof b.identityToken==='string','Sign in to refresh your wallet.',401);
      const principal=store.one<{principal:string}>('SELECT principal FROM actors WHERE id=?',actor.id)?.principal;
      requireGame(principal,'Account unavailable.',401);
      const {syncVerifiedWallet}=await import('../identity/privy.ts');
      await syncVerifiedWallet(this.env,actor.id,principal,b.identityToken).catch(()=>{throw new GameError('Wallet verification unavailable.',401)});
      return json({ok:true});
    }
    if(p==='/api/logout'&&post){store.sql.exec('DELETE FROM sessions WHERE token=?',hash(token));return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
    if(p==='/api/leaderboard'&&!post)return json({rows:store.leaders(url.searchParams.get('category')??'')});
    if(p.startsWith('/api/admin/')){
      const supplied=req.headers.get('authorization')??'';
      requireGame(this.env.KNOWFIVE_ADMIN_TOKEN&&timingSafeEqual(Buffer.from(hash(supplied)),Buffer.from(hash('Bearer '+this.env.KNOWFIVE_ADMIN_TOKEN))),'Administrator required.',403);
      if(p==='/api/admin/feedback'&&!post)return json(store.rows('SELECT * FROM feedback ORDER BY at DESC LIMIT 100'));
    }
    if(p.startsWith('/api/weekly')||p==='/api/admin/demo')return json(await weeklyRoute(p,url,post,b,actor,store,this.env,fn=>this.tx(fn),now));
    if(p.startsWith('/api/players/')&&!post){const a=store.one<Actor>('SELECT id,name,guest FROM actors WHERE id=? AND guest=0',p.slice(13));requireGame(a,'Player not found.',404);return json(store.profile(a,false));}
    requireGame(actor,'Enter as a guest or sign in.',401);
    if(p==='/api/profile'){if(post)store.sql.exec('UPDATE actors SET name=? WHERE id=?',actor.name=shortText(b.name,28,'a name'),actor.id);const profile=store.profile(actor,true);
      if(actor.guest)return json(profile);
      const wallet=await this.env.DB.prepare('SELECT address, expires_at AS expiresAt FROM identity_wallets WHERE player_id=?')
        .bind(actor.id).first<{address:string|null;expiresAt:number}>();
      return json({...profile,wallet:wallet?.address?{address:wallet.address,current:wallet.expiresAt*1000>now}:null});}
    if(p==='/api/feedback'&&post){store.limited('feedback:'+actor.id,Math.floor(now/3600000),8);store.sql.exec('INSERT INTO feedback VALUES(?,?,?,?,?)',randomUUID(),actor.id,'feedback',shortText(b.text,1500,'feedback'),now);return json({ok:true});}
    const realm=actor.guest?'guest':'registered';
    if(p==='/api/rooms'&&post||p==='/api/rooms/join'&&post){
      const active=store.active(actor.id);if(active){const current=this.tick(active,now);if(store.active(actor.id))return json(this.render(current,actor.id));}
      const m=this.tx(()=>{
        let room:Match;
        if(p.endsWith('/join')){room=store.room(String(b.code).trim().toUpperCase());requireGame(room.mode==='private'&&room.realm===realm,'This invitation requires a matching guest or registered account.',409);}
        else{
          requireGame(['public','practice','private'].includes(b.mode)&&[2,3].includes(b.capacity),'Choose a room type and capacity.');
          requireGame(categoryAvailability(this.env).some(c=>c.supported&&c.id===b.category),'Category unavailable.');
          if(b.mode==='practice')requireGame(actor.guest,'Use a temporary guest session for practice.',409);
          const queued=b.mode==='public'&&store.one<{code:string}>("SELECT code FROM rooms WHERE mode='public' AND phase='WAITING' AND category=? AND capacity=? AND realm=? AND deadline>? ORDER BY rowid LIMIT 1",b.category,b.capacity,realm,now);
          room=queued?store.room(queued.code):lobby(randomBytes(5).toString('hex').toUpperCase(),b.mode as Mode,b.category,b.capacity as Capacity,realm,now);
        }
        requireGame(categoryAvailability(this.env).some(c=>c.supported&&c.id===room.category),'This division is coming soon.',409);
        requireGame(room.deadline>now,'This invitation expired.',409);
        if(realm==='registered')for(const rival of room.seats){const count=store.one<{n:number}>('SELECT COUNT(*) n FROM results a JOIN results b ON a.code=b.code WHERE a.uid=? AND b.uid=? AND a.ranked=1 AND a.at>?',actor.id,rival.id,now-86400000)!.n;requireGame(count<RULES.pairLimit24h,'Daily repeat-opponent limit reached.',409);}
        addSeat(room,seat(actor.id,actor.name,!!actor.guest));
        if(room.mode==='practice')while(room.seats.length<room.capacity){const id='bot:'+room.code+':'+room.seats.length;store.pay('issuance',id,RULES.grant,'practice','grant:'+id);addSeat(room,seat(id,'Practice '+(room.seats.length===1?'Raven':'Prism'),true,true));}
        store.save(room);return room;
      });await this.schedule();this.sync(m.code);return json(this.render(m,actor.id));
    }
    const match=/^\/api\/rooms\/([A-F0-9]{10})(?:\/(action|socket))?$/.exec(p);requireGame(match,'Route not found.',404);
    const code=match[1];let m=this.tick(code,now);const mine=m.seats.find(s=>s.id===actor.id);requireGame(mine,'This is a private game table.',403);
    if(match[2]==='socket'&&!post){requireGame(req.headers.get('upgrade')?.toLowerCase()==='websocket','WebSocket required.',426);requireGame(this.ctx.getWebSockets(actor.id).length<6,'Too many live tabs.',429);const pair=new WebSocketPair();this.ctx.acceptWebSocket(pair[1],[code,actor.id]);return new Response(null,{status:101,webSocket:pair[0]});}
    if(!match[2]&&!post)return json(this.render(m,actor.id));
    requireGame(post&&match[2]==='action'&&typeof b.id==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(b.id)&&typeof b.type==='string','Invalid room command.');
    const actionHash=hash(JSON.stringify(b));
    const duplicate=()=>{const prev=store.one<{body:string}>('SELECT body FROM actions WHERE code=? AND uid=? AND key=?',code,actor.id,b.id);if(prev)requireGame(prev.body===actionHash,'Command already used.',409);return !!prev;};
    if(duplicate())return json(this.render(m,actor.id));
    if(b.type==='ready')requireGame(categoryAvailability(this.env).some(c=>c.supported&&c.id===m.category),'This division is coming soon.',409);
    const deck=b.type==='ready'&&m.phase==='READY'&&m.seats.every(s=>s.id===actor.id||s.ready)?buildDeck(await loadSnapshot(m.category,this.env),m.capacity):undefined;
    const accepted=Date.now();m=this.tick(code,accepted);
    this.tx(()=>{if(duplicate())return;
      if(b.type==='report'){const msg=m.chat.find(c=>c.id===b.message);requireGame(msg,'Message unavailable.');store.sql.exec('INSERT INTO feedback VALUES(?,?,?,?,?)',randomUUID(),actor.id,'report',JSON.stringify({code,...msg}),accepted);}
      else act(m,actor.id,b as Action,accepted,store,deck);
      store.sql.exec('INSERT INTO actions VALUES(?,?,?,?)',code,actor.id,b.id,actionHash);store.save(m);
    });await this.schedule();this.sync(code);return json(this.render(m,actor.id));
  }
  render(m:Match,id:string){return view(m,id,Date.now(),this.store.balance(id));}
}
