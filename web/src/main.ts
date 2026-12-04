import './style.css';
import './exhibit.css';
import './collection.css';
import {api,type Meta,type Session,type Room,type Cycle,type Leader,type Profile} from './api';
import {cardFront,cardBack,updateGallery,examples} from './cards';
import {showMatchProof,showChainStatus,type Envelope} from './proof';
import {mobileLinks} from './frontdoor';
import * as v from './views';
import {freshTable,tableView,ownClueMenu} from './room';
import {dialog,closeDialog,message,e,button} from './ui';
let quickCode='',weeklyCategory='cryptocurrencies';
let meta:Meta|null=null,session:Session={user:null,activeRoom:null},room:Room|null=null,ui=freshTable(),mode='public',capacity=2,category='cryptocurrencies',gallery=0,demo=false,filter='',theme=localStorage.getItem('theme')||'dark';
let profile:Profile|null=null,leaders:Leader[]=[],cycles:Cycle[]=[],failure='',busy=false,loading=false,epoch=0,socket:WebSocket|null=null,offset=0;
const app=document.querySelector<HTMLElement>('#app')!;
const path=()=>location.hash.slice(1).split('/'),page=()=>path()[0]||'home';
const go=(s:string)=>{location.hash=s};
const err=(x:unknown)=>x instanceof Error?x.message:'Request failed.';
function render(){
 document.documentElement.dataset.theme=theme;const p=page();document.documentElement.dataset.world=p==='room'&&room?room.category:p==='five-drop'?weeklyCategory:category;let content='';
 if(p==='home'||p==='main')content=v.home(gallery);
 else if(failure)content=v.statusPanel('Connection interrupted',failure);
 else if(p==='arena'||p==='join')content=v.arena(meta,session,category,capacity,mode,p==='join'?path()[1]||'':'',busy);
 else if(loading)content='<div class="width inner" role="status">Loading game data…</div>';
 else if(p==='room'&&room)content=tableView(room,ui,v.catName(room.category,meta?.categories));
 else if(p==='leaderboard')content=v.leaderboard(leaders,meta?.categories||[],filter);
 else if(p==='five-drop')content=v.weekly(cycles,meta?.categories||[],demo,session.user,weeklyCategory);
 else if((p==='profile'||p==='player')&&profile)content=v.profileView(profile,p==='profile',meta?.categories||[]);
 else if(p==='profile')content='<section class="width inner"><h1>YOUR PROFILE.</h1><p>Save your competitive record with email or a Solana wallet.</p>'+button('auth-open','Sign in','key')+' '+button('play-now','Play as guest','play')+'</section>';
 else content=v.statusPanel('Page unavailable','Return to the Arena to find a table.','go-arena','Enter arena');
 // Keep unsent chat across room broadcasts.
 const draft=document.querySelector<HTMLInputElement>('#chat-text'),draftText=draft?.value,focused=draft&&document.activeElement===draft;
 app.innerHTML=v.navigation(p,session,theme)+'<main id="main" tabindex="-1">'+content+'</main>'+v.foot();
 const chat=document.querySelector<HTMLInputElement>('#chat-text');if(chat&&draftText){chat.value=draftText;if(focused)chat.focus()}
 if(profile&&p==='profile'&&!profile.user.guest){const a=document.querySelector('#achievements');if(a)a.innerHTML='<h3>Achievements</h3>'+badges.map(x=>'<div class="badge"><img loading="lazy" src="/api/identity/metadata/'+e(x.id)+'.svg" alt=""><span>'+e(x.name)+' · '+(x.earned?'Earned':'Locked')+'</span>'+(x.earned?button('claim','Claim on Devnet',undefined,'data-id="'+e(x.id)+'"'):'')+'</div>').join('');document.querySelector('#account-controls')?.insertAdjacentHTML('beforeend',button('logout','Sign out'))}
 if(p==='home'||p==='main'){updateGallery(gallery);updateMotionControl()}
 tick();
}
let galleryPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let badges:{id:string;name:string;earned:boolean}[]=[];
function tick(){const node=document.querySelector('[data-countdown]');if(node&&room?.deadline){const t=Math.max(0,Math.ceil((room.deadline-Date.now()-offset)/1000));node.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');const timer=node.closest<HTMLElement>('.phase-timer');if(timer){const phases:Record<string,number>={CARD_REVEAL:6,OPENING:room.capacity===3?60:30,INVESTIGATION:room.capacity===3?180:120,PREDICTION:room.capacity===3?60:30};timer.style.setProperty('--remaining',String(Math.min(1,t/(phases[room.phase]||900))));timer.classList.toggle('urgent',t<=10)}}}
function receive(r:Room){
 if(r.commitment&&!r.result&&!sessionStorage.getItem('deal:'+r.code))sessionStorage.setItem('deal:'+r.code,r.commitment);
 if(room?.code===r.code&&r.now<room.now)return;
 if(r.code!==room?.code)ui=freshTable();if(room?.phase!==r.phase){if(r.phase==='OPENING'){ui.cardBack=true;ui.collapsed=false}if(r.phase==='INVESTIGATION')ui.collapsed=matchMedia('(max-width:610px)').matches;}room=r;offset=r.now-Date.now();session.activeRoom=['CANCELLED','COMPLETE'].includes(r.phase)?null:r.code;render()}
async function sync(code:string){const r=await api<Room>('/rooms/'+code);if(page()==='room'&&path()[1]===code&&(!room||r.code!==room.code||r.now>=room.now))receive(r)}
function connect(code:string){
 if(socket||page()!=='room')return;const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/rooms/'+code+'/socket');socket=ws;
 ws.onopen=()=>{if(ws===socket){ui.connected=true;render();void sync(code).catch(()=>{})}};
 ws.onmessage=()=>void sync(code).catch(x=>message(err(x)));
 ws.onclose=()=>{if(ws!==socket)return;socket=null;ui.connected=false;render();};
}
async function refresh(){
 const turn=++epoch,p=page(),id=path()[1];socket?.close();socket=null;ui.connected=false;failure='';loading=true;profile=null;render();
 try{
 if(!meta){const boot=await api<{meta:Meta;session:Session}>('/bootstrap');if(turn!==epoch)return;meta=boot.meta;session=boot.session}
 else if(p!=='room'){const latest=await api<Session>('/me');if(turn!==epoch)return;session=latest}
 if(p==='room'){const r=await api<Room>('/rooms/'+encodeURIComponent(id));if(turn!==epoch)return;receive(r);connect(r.code);if(quickCode===r.code){quickCode='';void command('ready').catch(x=>message(err(x)))}}
 if(p==='leaderboard')leaders=(await api<{rows:Leader[]}>('/leaderboard?category='+encodeURIComponent(filter))).rows;
 if(p==='five-drop')cycles=(await api<{cycles:Cycle[]}>('/weekly?demo='+Number(demo)+'&category='+encodeURIComponent(weeklyCategory))).cycles;
 if(p==='player'||(p==='profile'&&session.user)){profile=await api<Profile>(p==='profile'?'/profile':'/players/'+encodeURIComponent(id));if(p==='profile'&&!profile.user.guest)badges=await api('/identity/badges')}
 }catch(x){if(turn===epoch)failure=err(x)}finally{if(turn===epoch){loading=false;render()}}
}
async function guest(){if(!session.user)session=await api<Session>('/guest',{})}
async function enter(payload:Record<string,unknown>,join=false){await guest();const r=await api<Room>('/rooms'+(join?'/join':''),payload);if(payload.quick&&r.phase==='READY'){quickCode=r.code}go('room/'+r.code)}
async function command(type:string,fields:Record<string,unknown>={}){if(!room)return;const r=await api<Room>('/rooms/'+room.code+'/action',{...fields,type,id:crypto.randomUUID()});receive(r);closeDialog()}
function chooseClue(action:string,target:string){if(!room?.own)return;dialog('Choose a private clue',room.own.clues.filter(c=>!c.public).map(c=>button(action,c.text,undefined,'data-target="'+e(target)+'" data-id="'+c.index+'"')).join(''))}
async function click(a:string,id:string,target:string,value:string){
 switch(a){
 case 'theme':theme=theme==='dark'?'light':'dark';localStorage.setItem('theme',theme);render();return;
 case 'how':case 'rules':case 'privacy':dialog(a==='how'?'How to play':a==='rules'?'Edition rules':'Privacy',v[a]());return;
 case 'feedback':dialog('Send feedback','<form data-form="feedback"><label class="field">Your feedback<textarea required maxlength="1500" name="text"></textarea></label><button class="button primary">Send feedback</button></form>');return;
 case 'close-dialog':closeDialog();return;
 case 'inspect-art':case 'inspect-back':{
 const c=examples[gallery],back=a==='inspect-back';
 dialog(c.name,'<div class="gallery-inspection">'+(back?cardBack(c,c.category,c.clues,true):cardFront(c,c.category,'gallery'))+'</div><div class="inspect-actions">'+button(back?'inspect-art':'inspect-back',back?'Show identity':'Read the five clues','flip')+'<a href="'+e(c.source)+'" rel="noopener" target="_blank">Source ↗</a></div>');return}
 case 'prev-art':case 'next-art':gallery=(gallery+(a==='next-art'?1:examples.length-1))%examples.length;updateGallery(gallery);return;
 case 'pause-art':galleryPaused=!galleryPaused;updateMotionControl();return;
 case 'menu':dialog('Menu',mobileLinks(page()));return;
 case 'credits':{const {imageCredits}=await import('./credits');dialog('Image credits',imageCredits());return}
 case 'pick-category':category=id;go('arena');return;
 case 'play-now':closeDialog();if(!meta)await refresh();await guest();if(session.activeRoom){go('room/'+session.activeRoom);return}if(!session.user?.guest){go('arena');return}await enter({mode:'practice',category:'cryptocurrencies',capacity:2,quick:true});return;
 case 'go-arena':go('arena');return;
 case 'mode':mode=value;render();return;
 case 'capacity':capacity=Number(value);render();return;
 case 'start':await enter({mode,category,capacity});return;
 case 'retry':await refresh();return;
 case 'auth-open':if(!meta?.privyAppId)throw new Error('Sign-in is unavailable. Guest play is available.');closeDialog();(await import('./auth')).signIn(meta.privyAppId,s=>{session=s;void refresh()});return;
 case 'logout':await (await import('./auth')).logout();await refresh();return;
 case 'start-demo':await guest();await api('/weekly/demo',{category:weeklyCategory});await refresh();return;
 case 'weekly-mode':demo=value==='demo';await refresh();return;
 case 'claim':{const r=await api<{status:string}>('/identity/claim',{badge:id});showChainStatus(r,'claim',id);return}
 }
 if(!room)return;
 switch(a){
 case 'copy-invite':await navigator.clipboard.writeText(location.origin+'/#join/'+room.code);message('Invitation copied.');return;
 case 'ready':await command('ready');return;
 case 'open-pack':case 'skip-pack':await command('open');return;
 case 'collapse-card':ui.collapsed=!ui.collapsed;render();return;
 case 'flip-card':ui.cardBack=!ui.cardBack;ui.collapsed=false;render();return;
 case 'show-clues':case 'mobile-card':ui.cardBack=true;ui.collapsed=false;render();document.querySelector('.personal')?.scrollIntoView({block:'start'});return;
 case 'clue-menu':{const c=room.own?.clues.find(c=>c.index===Number(id));if(c)dialog('Clue '+(c.index+1),ownClueMenu(room,c,ui.opponent));return}
 case 'submit-opening':await command('opening',{index:Number(id)});return;
 case 'opponent':ui.opponent=id;render();return;
 case 'intel-tab':ui.infoTab=id;render();return;
 case 'investigate':case 'compare':case 'mute':await command(a,{target});return;
 case 'report':await command('report',{message:id});message('Report received.');return;
 case 'dim':await command('dim',{target,candidate:id});return;
 case 'start-offer':chooseClue('offer-clue',target);return;
 case 'offer-clue':await command('offer',{target,index:Number(id)});ui.infoTab='offers';render();return;
 case 'accept-offer':chooseClue('counter-clue',id);return;
 case 'counter-clue':await command('accept',{offer:target,index:Number(id)});return;
 case 'confirm-offer':{
 const offer=room.offers.find(o=>o.id===id);await command('confirm',{offer:id});
 if(offer){ui.opponent=offer.to;ui.infoTab='intel';render();message('Exchange complete. The acquired clue is on your opponent board.')}return}
 case 'cancel-offer':case 'decline-offer':await command(a==='cancel-offer'?'cancelOffer':'decline',{offer:id});return;
 case 'list-own':chooseClue('sell',room.me);return;
 case 'sell':dialog('List clue for sale','<form data-form="sell" data-target="'+e(target)+'" data-id="'+e(id)+'"><label class="field">Price in KNOW<select name="price">'+[10,20,30,40,50].map(n=>'<option value="'+n+'">'+(n/100).toFixed(2)+'</option>').join('')+'</select></label><button class="button primary">List clue</button></form>');return;
 case 'buy':{
 const listing=room.listings.find(l=>l.id===id);await command('buy',{listing:id});
 if(listing){ui.opponent=listing.subject;ui.infoTab='intel';render();message('Clue acquired · '+(listing.price/100).toFixed(2)+' KNOW paid.')}return}
 case 'cancel-listing':await command('cancelListing',{listing:id});return;
 case 'chat-toggle':ui.chatOpen=!ui.chatOpen;render();return;
 case 'leave-room':dialog('Leave this table?','<p>Leaving an active match forfeits your seat.</p>'+button('confirm-leave','Leave table')+' '+button('close-dialog','Stay'));return;
 case 'confirm-leave':await command('leave');go('arena');return;
 case 'download-proof':{const file=URL.createObjectURL(new Blob([JSON.stringify(room.result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=file;a.download='knowfive-'+room.code+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(file),1500);return}
 case 'receipt':await showMatchProof(room.result as unknown as Envelope&{dealProof:Envelope},sessionStorage.getItem('deal:'+room.code));return;
 case 'chain-receipt':{const r=await api<{status:string}>('/identity/receipt',{code:room.code});showChainStatus(r,'receipt');return}
 }
}
async function submit(form:HTMLFormElement){const f=new FormData(form),val=(k:string)=>String(f.get(k)||'');
 switch(form.dataset.form){
 case 'join':await enter({code:val('code')},true);return;
 case 'rename':await api('/profile',{name:val('name')});await refresh();return;
 case 'feedback':await guest();await api('/feedback',{text:val('text')});closeDialog();message('Feedback received.');return;
 case 'predict':await command('predict',{guesses:room!.players.filter(p=>p.id!==room!.me).map(p=>({target:p.id,candidate:val('candidate:'+p.id),confidence:Number(val('confidence:'+p.id))}))});return;
 case 'chat':await command('chat',{text:val('text')});{const field=document.querySelector<HTMLInputElement>('#chat-text');if(field)field.value=''}return;
 case 'sell':await command('list',{index:Number(form.dataset.id),subject:form.dataset.target,price:Number(val('price'))});return;
 case 'weekly':await guest();await api('/weekly/entry',{id:form.dataset.id,candidate:val('candidate'),bonus:val('bonus')});await refresh();return;
 }}
async function guard(fn:()=>Promise<void>){if(busy)return;busy=true;try{await fn()}catch(x){message(err(x))}finally{busy=false;if(page()==='arena'||page()==='join')render()}}
document.addEventListener('click',ev=>{const b=(ev.target as Element).closest<HTMLElement>('[data-act]');if(b){ev.preventDefault();void guard(()=>click(b.dataset.act!,b.dataset.id||'',b.dataset.target||'',b.dataset.value||''))}});
document.addEventListener('submit',ev=>{const form=ev.target as HTMLFormElement;if(form.dataset.form){ev.preventDefault();void guard(()=>submit(form))}});
document.addEventListener('change',ev=>{const f=ev.target as HTMLSelectElement;if(f.dataset.input==='category'){category=f.value;render()}if(f.dataset.input==='weekly-category'){weeklyCategory=f.value;void refresh()}if(f.dataset.input==='leaders'){filter=f.value;void refresh()}if(f.dataset.pred&&f.dataset.target){const p=ui.predictions[f.dataset.target]??={candidate:'',confidence:''};p[f.dataset.pred==='candidate'?'candidate':'confidence']=f.value}});
let gesture:{x:number;y:number;kind:'pack'|'gallery'}|null=null;
document.addEventListener('pointerdown',ev=>{
 const target=ev.target as Element;
 if(target.closest('#pack'))gesture={x:ev.clientX,y:ev.clientY,kind:'pack'};
 else if(target.closest('.display-case')&&!target.closest('button'))gesture={x:ev.clientX,y:ev.clientY,kind:'gallery'};
});
document.addEventListener('pointercancel',()=>{gesture=null});
document.addEventListener('pointerup',ev=>{
 const start=gesture;gesture=null;if(!start)return;
 const dx=ev.clientX-start.x;if(Math.abs(dx)<40||Math.abs(dx)<Math.abs(ev.clientY-start.y)*1.25)return;
 if(start.kind==='pack'&&room?.phase==='CARD_REVEAL')void guard(()=>command('open'));
 if(start.kind==='gallery')void click(dx<0?'next-art':'prev-art','','','');
});
document.addEventListener('keydown',ev=>{
 if(!(ev.target as Element).closest('.display-case')||!['ArrowLeft','ArrowRight'].includes(ev.key))return;
 ev.preventDefault();void click(ev.key==='ArrowLeft'?'prev-art':'next-art','','','');
});
window.addEventListener('hashchange',()=>{closeDialog();window.scrollTo(0,0);void refresh()});
window.setInterval(()=>{tick();if(page()==='five-drop'&&!loading&&!document.hidden){
 const now=Date.now(),due=[...document.querySelectorAll<HTMLElement>('[data-week-next]')].some(el=>Number(el.dataset.weekNext)>0&&Number(el.dataset.weekNext)<=now);
 if(due)void refresh();}},500);window.setInterval(()=>{if(page()==='room'&&room&&!['CANCELLED','COMPLETE'].includes(room.phase)&&(!socket||room.deadline&&room.deadline<=Date.now()+offset)){void sync(room.code).catch(()=>{});connect(room.code)}},3500);
function updateMotionControl(){const control=document.querySelector<HTMLElement>('[data-motion-toggle]');if(control){control.textContent=galleryPaused?'▷':'Ⅱ';control.setAttribute('aria-label',galleryPaused?'Resume showcase':'Pause showcase');document.querySelector('.display-case')?.classList.toggle('paused',galleryPaused)}}
window.setInterval(()=>{if(!galleryPaused&&page()==='home'&&!document.hidden&&!document.querySelector('dialog[open],.display-case:focus-within,.display-case:hover')){gallery=(gallery+1)%examples.length;updateGallery(gallery)}},10000);
document.addEventListener('error',ev=>{if(ev.target instanceof HTMLImageElement&&ev.target.hasAttribute('data-identity-image')){ev.target.hidden=true;ev.target.closest('.identity-window')?.classList.add('missing-image')}},true);
render();void refresh();
