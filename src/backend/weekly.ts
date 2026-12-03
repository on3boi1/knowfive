import {buildDeck,categoryAvailability,loadSnapshot,type DataEnvironment,type Deck} from '../data/index.ts';
import {distribute,platformFee,requireGame,RULES} from './rules.ts';
import type {Actor,Store} from './store.ts';
type Tx=<T>(fn:()=>T)=>T;
type Cycle={id:string;category:string;start:number;step:number;demo:number;deck:string;result:string|null};
type Entry={uid:string;candidate:string;bonus:string;at:number};
const DAY=86400000;
export function initWeekly(s:Store){s.sql.exec(`CREATE TABLE IF NOT EXISTS weeks(id TEXT PRIMARY KEY,category TEXT,start INTEGER,step INTEGER,demo INTEGER,deck TEXT,result TEXT);
 CREATE TABLE IF NOT EXISTS entries(cycle TEXT,uid TEXT,candidate TEXT,bonus TEXT,at INTEGER,payout INTEGER DEFAULT 0,PRIMARY KEY(cycle,uid));`)}
function startOfWeek(now:number){const d=new Date(now);d.setUTCHours(RULES.weeklyReleaseHourUTC,0,0,0);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return +d>now?+d-7*DAY:+d}
async function create(s:Store,env:DataEnvironment,category:string,start:number,demo=false){
 const id=(demo?'judge-':'week-')+start+'-'+category;
 if(!s.one('SELECT id FROM weeks WHERE id=?',id)){const deck=buildDeck(await loadSnapshot(category,env),3);s.sql.exec('INSERT OR IGNORE INTO weeks VALUES(?,?,?,?,?,?,NULL)',id,category,start,demo?60000:DAY,Number(demo),JSON.stringify(deck))}
 return id;
}
const prompt='How many other candidates also fit the fifth clue?';
function bonus(deck:Deck){return String(deck.pool.find(c=>c.id===deck.assigned[0])!.clues[4].evidence.matched-1)}
function finish(s:Store,c:Cycle,now:number){
 if(c.result||now<c.start+(RULES.weeklyCloseDay*c.step))return;
 const deck=JSON.parse(c.deck) as Deck,answer=deck.assigned[0],entries=s.rows<Entry>('SELECT * FROM entries WHERE cycle=? ORDER BY at,rowid',c.id);
 const winners=entries.filter(e=>e.candidate===answer&&e.bonus===bonus(deck)).slice(0,5);
 const total=entries.length*RULES.weeklyEntry,fee=winners.length?platformFee(total):0;
 const shares=distribute(total-fee,RULES.weeklyWeights.slice(0,winners.length));
 const escrow='weekly:'+c.id;
 for(const [i,e] of (winners.length?winners:entries).entries()){
 const reward=winners.length?shares[i]:RULES.weeklyEntry;
 s.pay(escrow,c.demo?'demo:'+c.id+':'+e.uid:e.uid,reward,winners.length?'weekly prize':'weekly refund',c.id+':settle:'+e.uid);
 s.sql.exec('UPDATE entries SET payout=? WHERE cycle=? AND uid=?',reward,c.id,e.uid);}
 if(fee)s.pay(escrow,c.demo?'fees:demo':'fees:registered',fee,'weekly fee',c.id+':fee');
 c.result=JSON.stringify({answer,bonus:bonus(deck),winners:winners.map((e,i)=>({id:e.uid,payout:shares[i]}))});s.sql.exec('UPDATE weeks SET result=? WHERE id=?',c.result,c.id);
}
export async function runWeekly(s:Store,env:DataEnvironment,tx:Tx,now:number,category?:string){
 for(const c of s.rows<Cycle>('SELECT * FROM weeks WHERE result IS NULL AND start+step*5<=?',now))tx(()=>finish(s,c,now));
 const start=startOfWeek(now);
 for(const c of categoryAvailability(env).filter(c=>c.supported&&(!category||c.id===category)))await create(s,env,c.id,start);
}
export async function weeklyRoute(path:string,url:URL,post:boolean,b:Record<string,unknown>,actor:Actor|undefined,s:Store,env:DataEnvironment,tx:Tx,now:number){
 if(path==='/api/admin/demo'&&post){const category=String(b.category??'general');requireGame(categoryAvailability(env).some(c=>c.id===category&&c.supported),'Category unavailable.');return {id:await create(s,env,category,now,true)}}
 if(path==='/api/weekly/entry'&&post){
 requireGame(actor,'Enter as a guest or sign in.',401);const c=s.one<Cycle>('SELECT * FROM weeks WHERE id=?',String(b.id));
 requireGame(c&&now>=c.start+c.step*RULES.weeklyEntryDay&&now<c.start+c.step*RULES.weeklyCloseDay,'Entries are closed.',409);
 requireGame(c.demo||!actor.guest,'Sign in for the weekly competition.',403);
 const deck=JSON.parse(c.deck) as Deck;requireGame(deck.pool.some(p=>p.id===b.candidate)&&deck.pool.some((_,i)=>String(i)===b.bonus),'Choose an identity and bonus answer.');
 return tx(()=>{requireGame(!s.one('SELECT uid FROM entries WHERE cycle=? AND uid=?',c.id,actor.id),'Your entry is already locked.',409);
 const wallet=c.demo?'demo:'+c.id+':'+actor.id:actor.id;if(c.demo)s.pay('issuance',wallet,RULES.weeklyEntry,'demo credits','grant:'+wallet);
 s.pay(wallet,'weekly:'+c.id,RULES.weeklyEntry,'weekly entry',c.id+':entry:'+actor.id);
 s.sql.exec('INSERT INTO entries(cycle,uid,candidate,bonus,at) VALUES(?,?,?,?,?)',c.id,actor.id,String(b.candidate),String(b.bonus),now);return {ok:true}});
 }
 requireGame(!post&&path==='/api/weekly','Competition route unavailable.',404);
 return {cycles:s.rows<Cycle>('SELECT * FROM weeks WHERE demo=? ORDER BY start DESC,category LIMIT 16',Number(url.searchParams.get('demo')==='1')).map(c=>{
 tx(()=>finish(s,c,now));const deck=JSON.parse(c.deck) as Deck,card=deck.pool.find(p=>p.id===deck.assigned[0])!,n=Math.max(0,Math.min(5,1+Math.floor((now-c.start)/c.step)));
 const entries=s.one<{n:number}>('SELECT COUNT(*) n FROM entries WHERE cycle=?',c.id)!.n;
 return {id:c.id,category:c.category,demo:!!c.demo,openedAt:c.start,entriesOpen:c.start+4*c.step,closesAt:c.start+5*c.step,nextAt:c.start+n*c.step,poolTotal:entries*RULES.weeklyEntry,entries,clues:card.clues.slice(0,n).map(({text,weight})=>({text,weight})),pool:deck.pool.map(({id,name,symbol})=>({id,name,symbol})),bonusPrompt:prompt,bonusOptions:deck.pool.map((_,i)=>String(i)),status:c.result?'closed':n===5?'open':'revealing',entered:!!actor&&!!s.one('SELECT uid FROM entries WHERE uid=? AND cycle=?',actor.id,c.id),result:c.result?JSON.parse(c.result):null};
 })};
}
