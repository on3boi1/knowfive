import {comparisonOptions, investigationOptions, plausible, selectComparison, type Comparison} from '../data/intelligence.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { type Deck } from '../data/index.ts';
import { makeCommitment } from '../identity/commitment.ts';
import { RULES, durations, integer, platformFee, requireGame, score2, shortText, type Capacity, type Mode } from './rules.ts';

export type Seat = { id:string; name:string; wallet:string; guest:boolean; bot:boolean; ready:boolean; opened:boolean; forfeited:boolean };
type Guess = {target:string; candidate:string; confidence:number};
type Offer = {id:string; from:string; to:string; index:number; counter?:number; status:'open'|'countered'|'completed'|'declined'|'cancelled'|'expired'};
type Listing = {id:string;seller:string;subject:string;index:number;price:number;buyers:string[];active:boolean};
type GuessSet = {at:number;seq:number;guesses:Guess[]};
type Phase = 'WAITING'|'READY'|'CARD_REVEAL'|'OPENING'|'INVESTIGATION'|'PREDICTION'|'SETTLEMENT'|'COMPLETE'|'CANCELLED';
type Ranking = {id:string;rank:number;score:number;score2:number;complete:boolean;correct:number;incorrect:number;gross:number;net:number;marketEarned?:number;marketSpent?:number};
export interface Match {
  code:string;mode:Mode;category:string;capacity:Capacity;version:string;realm:string;created:number;phase:Phase;deadline:number;seats:Seat[];
  deck:Deck|null; cards:Record<string,string>; choices:Record<string,number>; revealed:boolean;
  known:Record<string,Record<string,number[]>>; comparisons:Record<string,Record<string,string>>; comparisonFacts?:Record<string,Record<string,Comparison>>; investigated:string[]; trades:Record<string,number>;
  boards:Record<string,Record<string,string[]>>; offers:Offer[]; listings:Listing[]; guesses:Record<string,GuessSet>; seq:number;
  chat:{id:string;from:string;text:string;at:number}[]; muted:Record<string,string[]>; commit:{digest:string;salt:string}|null;
  result:null|{rankings:Ranking[];identities:Record<string,string>;void:boolean;at:number;fee:number;digest:string;salt:string;payload:unknown};
}
export interface MatchIO {pay:(from:string,to:string,amount:number,reason:string,id:string)=>void; balance:(wallet:string)=>number; record:(m:Match)=>void; recentComparisons:(id:string,category:string)=>string[]; rememberComparison:(id:string,category:string,family:string)=>void}
export function seat(id:string,name:string,guest:boolean,bot=false,wallet=id):Seat {
  return {id,name,guest,bot,wallet,ready:bot,opened:bot,forfeited:false};
}
export function lobby(code:string,mode:Mode,category:string,capacity:Capacity,realm:string,now:number):Match {
  return {code,mode,category,capacity,realm,created:now,version:RULES.version,phase:'WAITING',deadline:now+RULES.lobbyMs,seats:[],deck:null,cards:{},choices:{},revealed:false,known:{},comparisons:{},investigated:[],trades:{},boards:{},offers:[],listings:[],guesses:{},seq:0,chat:[],muted:{},commit:null,result:null};
}
export function addSeat(m:Match,s:Seat) {
  requireGame(m.phase==='WAITING' && m.seats.length<m.capacity && !m.seats.some(p=>p.id===s.id),'This room is full or already started.',409);
  m.seats.push(s); m.known[s.id]={}; m.comparisons[s.id]={}; m.boards[s.id]={}; m.trades[s.id]=0; m.muted[s.id]=[];
  if(m.seats.length===m.capacity) m.phase='READY';
}
function player(m:Match,id:unknown) {
  const p=m.seats.find(p=>p.id===id);
  requireGame(p,'This player is not in this room.',403); return p;
}
function opponent(m:Match,me:string,id:unknown) { const p=player(m,id); requireGame(p.id!==me,'Select an opponent.'); return p; }
function card(m:Match,id:string) {const c=m.deck?.pool.find(c=>c.id===m.cards[id]); requireGame(c,'This card has not been dealt.',409); return c;}
function clue(m:Match,id:string,index:unknown) {const n=integer(index,0,4); return card(m,id).clues[n];}
function knows(m:Match,who:string,subject:string,n:number) {return who===subject||(m.revealed && m.choices[subject]===n)||(m.known[who]?.[subject]||[]).includes(n);}
function give(m:Match,who:string,subject:string,n:number) {(m.known[who][subject]??=[]).push(n);}
function pick<T>(a:T[]):T {requireGame(a.length,'No eligible information remains.',409);return a[randomInt(a.length)];}
function remain(m:Match,who:string,subject:string) {return [0,1,2,3,4].filter(n=>!knows(m,who,subject,n));}
function leads(m:Match,me:string,target:string){
  const own=card(m,me), rival=card(m,target);
  const known=[0,1,2,3,4].filter(i=>knows(m,me,target,i));
  const previous=m.comparisonFacts?.[me]?.[target];
  const remaining=plausible(m.deck!.pool,own.id,known.map(i=>rival.clues[i]),previous);
  return {investigations:investigationOptions(rival,known,remaining),
    comparisons:m.comparisons[me][target]?[]:comparisonOptions(own,rival,m.deck!.pool,remaining)};
}
function all(m:Match,fn:(s:Seat)=>boolean){return m.seats.every(p=>p.forfeited||fn(p));}
function opening(m:Match,at:number) {
  m.phase='OPENING'; m.deadline=at+durations(m.capacity).openingMs;
  for(const p of m.seats) {p.opened=true;if(p.bot){
    const hand=card(m,p.id).clues,mostPlausible=Math.max(...hand.map(c=>c.evidence.matched));
    m.choices[p.id]=pick(hand.flatMap((c,i)=>c.evidence.matched===mostPlausible?[i]:[]));
  }}
}
function investigation(m:Match,at:number) {
  for(const p of m.seats) m.choices[p.id]??=randomInt(5);
  m.revealed=true; m.phase='INVESTIGATION'; m.deadline=at+durations(m.capacity).investigationMs;
  for(const p of m.seats.filter(p=>p.bot)){
    const n=pick([0,1,2,3,4].filter(n=>n!==m.choices[p.id]));
    m.listings.push({id:randomUUID(),seller:p.id,subject:p.id,index:n,price:RULES.saleMin,buyers:[],active:true});
  }
}
function prediction(m:Match,at:number) {
  m.phase='PREDICTION';m.deadline=at+durations(m.capacity).predictionMs;
  for(const l of m.listings)l.active=false;
  for(const o of m.offers)if(o.status==='open'||o.status==='countered')o.status='expired';
  for(const p of m.seats.filter(p=>p.bot&&!p.forfeited)){
    const guesses=m.seats.filter(s=>s.id!==p.id).map(s=>{
      const seen=[m.choices[s.id],...(m.known[p.id][s.id]||[])].map(n=>card(m,s.id).clues[n]);
      const candidates=m.deck!.pool.filter(c=>c.id!==m.cards[p.id]&&seen.every(cl=>cl.evidence.matches.includes(c.id))).map(c=>c.id);
      // Practice uses visible clue text and shared candidates only. It can be wrong.
      return {target:s.id,candidate:pick(candidates.length?candidates:m.deck!.pool.filter(c=>c.id!==m.cards[p.id]).map(c=>c.id)),confidence:50};
    });m.guesses[p.id]={at,seq:++m.seq,guesses};
  }
}
export const dealPayload=(m:Match)=>({room:m.code,version:m.version,snapshot:m.deck?.id,cards:m.cards,clues:Object.fromEntries(m.seats.map(s=>[s.id,card(m,s.id).clues.map(c=>({text:c.text,weight:c.weight}))]))});
function settle(m:Match,at:number,io:MatchIO) {
  m.phase='SETTLEMENT';
  const ranks=m.seats.map(p=>{
    const entry=m.guesses[p.id]; const complete=!!entry&&!p.forfeited;
    const guesses=complete?entry.guesses:[];
    const twice=guesses.reduce((acc,g)=>acc+score2(g.confidence,m.cards[g.target]===g.candidate),0);
    const correct=guesses.filter(g=>m.cards[g.target]===g.candidate).length;
    const marketEarned=m.listings.filter(l=>l.seller===p.id).reduce((sum,l)=>sum+l.price*l.buyers.length,0);
    const marketSpent=m.listings.filter(l=>l.buyers.includes(p.id)).reduce((sum,l)=>sum+l.price,0);
    return {id:p.id,marketEarned,marketSpent,rank:0,score:twice/2,score2:twice,complete,correct,incorrect:guesses.length-correct,gross:0,net:marketEarned-marketSpent-RULES.entry};
  }).sort((a,b)=>Number(b.complete)-Number(a.complete)||b.score2-a.score2||(m.guesses[a.id]?.at??Infinity)-(m.guesses[b.id]?.at??Infinity)||(m.guesses[a.id]?.seq??0)-(m.guesses[b.id]?.seq??0)||a.id.localeCompare(b.id));
  const voided=!ranks[0].complete, total=m.seats.length*RULES.entry, fee=voided?0:platformFee(total), escrow='match:'+m.code;
  for(const [i,r] of ranks.entries()){
    r.rank=i+1;r.gross=voided?RULES.entry:(i===0?total-fee:0);r.net+=r.gross;
    if(r.gross)io.pay(escrow,player(m,r.id).wallet,r.gross,voided?'refund':'payout',m.code+':prize:'+r.id);
  }
  if(fee)io.pay(escrow,'fees:'+m.realm,fee,'platform',m.code+':fee');
  const payload={room:m.code,snapshot:m.deck!.id,deal:m.commit!.digest,identities:{...m.cards},predictions:m.guesses,rankings:ranks,void:voided,fee};
  const proof=makeCommitment(payload);
  m.result={rankings:ranks,identities:{...m.cards},void:voided,at,fee,payload,...proof}; m.phase='COMPLETE';m.deadline=0;io.record(m);
}
export function advance(m:Match,now:number,io:MatchIO) {
  while(m.deadline && now>=m.deadline){
    const at=m.deadline;
    switch(m.phase){
      case 'WAITING':case 'READY':m.phase='CANCELLED';m.deadline=0;break;
      case 'CARD_REVEAL':opening(m,at);break;
      case 'OPENING':investigation(m,at);break;
      case 'INVESTIGATION':prediction(m,at);break;
      case 'PREDICTION':settle(m,at,io);break;
      default:m.deadline=0;
    }
  }
}
function deal(m:Match,deck:Deck,at:number,io:MatchIO) {
  requireGame(deck.assigned.length===m.capacity&&new Set(deck.assigned).size===m.capacity&&deck.pool.length===RULES.poolSize[m.capacity]&&deck.assigned.every(id=>deck.pool.some(c=>c.id===id&&c.clues.length===5)),'A verified deal is unavailable.',503);
  m.deck=deck;
  m.seats.forEach((p,i)=>{io.pay(p.wallet,'match:'+m.code,RULES.entry,'entry',m.code+':entry:'+p.id);m.cards[p.id]=deck.assigned[i];});
  m.commit=makeCommitment(dealPayload(m));m.phase='CARD_REVEAL';m.deadline=at+RULES.packMs;
}
function trade(m:Match,o:Offer) {
  requireGame(o.counter!==undefined && m.trades[o.from]<m.capacity-1 && m.trades[o.to]<m.capacity-1,'Exchange limit reached.',409);
  requireGame(!knows(m,o.to,o.from,o.index)&&!knows(m,o.from,o.to,o.counter),'One of these clues is already known.',409);
  give(m,o.to,o.from,o.index);give(m,o.from,o.to,o.counter);
  m.trades[o.from]++;m.trades[o.to]++;o.status='completed';
}
function buy(m:Match,buyer:Seat,l:Listing,io:MatchIO) {
  requireGame(l.active&&buyer.id!==l.seller&&!knows(m,buyer.id,l.subject,l.index)&&!l.buyers.includes(buyer.id),'This offer is no longer eligible.',409);
  io.pay(buyer.wallet,player(m,l.seller).wallet,l.price,'market',m.code+':sale:'+l.id+':'+buyer.id);
  give(m,buyer.id,l.subject,l.index);l.buyers.push(buyer.id);
}
export type Action = Record<string,unknown> & {type:string};
export function act(m:Match,me:string,a:Action,at:number,io:MatchIO,deck?:Deck) {
  const s=player(m,me);
  const phase=(p:Phase)=>requireGame(m.phase===p,'This action is closed in the current phase.',409);
  requireGame(!s.forfeited,'You already left this match.',409);
  if(a.type==='leave'){
    requireGame(m.phase!=='COMPLETE'&&m.phase!=='CANCELLED','Room already closed.',409);
    if(!m.deck){m.phase='CANCELLED';m.deadline=0;return;}
    s.forfeited=true;
    if(all(m,p=>!!m.guesses[p.id]))settle(m,at,io);return;
  }
  if(a.type==='ready'){
    phase('READY');s.ready=true;
    if(all(m,p=>p.ready)){requireGame(deck,'The verified snapshot is not ready.',503);deal(m,deck,at,io);}return;
  }
  if(a.type==='open'){phase('CARD_REVEAL');s.opened=true;if(all(m,p=>p.opened))opening(m,at);return;}
  if(a.type==='opening'){phase('OPENING');requireGame(m.choices[me]===undefined,'Your clue is already locked.',409);m.choices[me]=integer(a.index,0,4);if(all(m,p=>m.choices[p.id]!==undefined))investigation(m,at);return;}
  if(a.type==='predict'){
    phase('PREDICTION');requireGame(!m.guesses[me],'Your predictions are locked.',409);
    requireGame(Array.isArray(a.guesses)&&a.guesses.length===m.capacity-1,'Choose an identity and confidence for every opponent.');
    const guesses:Guess[]=a.guesses.map(g=>{requireGame(g&&typeof g==='object','Invalid prediction.');const target=opponent(m,me,g.target).id;requireGame(m.deck!.pool.some(c=>c.id===g.candidate)&&RULES.confidence.includes(g.confidence),'Choose an identity and a listed confidence.');return {target,candidate:g.candidate,confidence:g.confidence};});
    requireGame(new Set(guesses.map(g=>g.target)).size===guesses.length,'Each opponent needs one prediction.');
    m.guesses[me]={at,seq:++m.seq,guesses};if(all(m,p=>!!m.guesses[p.id]))settle(m,at,io);return;
  }
  if(a.type==='mute'){const target=opponent(m,me,a.target).id;const old=m.muted[me];m.muted[me]=old.includes(target)?old.filter(x=>x!==target):[...old,target];return;}
  if(a.type==='chat'){
    requireGame(!['CANCELLED','COMPLETE'].includes(m.phase),'Chat is closed.',409);
    const text=shortText(a.text,RULES.messageLength,'a message');
    requireGame(!/(https?:\/\/|www\.)/i.test(text),'Links are disabled in room chat.');
    requireGame(m.chat.filter(c=>c.from===me&&at-c.at<10000).length<3&&!m.chat.some(c=>c.from===me&&at-c.at<20000&&c.text===text),'Please wait before sending another message.',429);
    m.chat.push({id:randomUUID(),from:me,text,at});m.chat=m.chat.slice(-RULES.roomChatLimit);return;
  }
  if(a.type==='dim'){
    requireGame(m.phase==='INVESTIGATION'||m.phase==='PREDICTION','Your board is closed.',409);
    const target=opponent(m,me,a.target).id;const candidate=a.candidate;requireGame(typeof candidate==='string'&&m.deck!.pool.some(c=>c.id===candidate),'Choose a candidate from this room.');
    const list=m.boards[me][target]??[];m.boards[me][target]=list.includes(candidate)?list.filter(c=>c!==candidate):[...list,candidate];return;
  }
  phase('INVESTIGATION');
  if(a.type==='investigate'||a.type==='compare'){
    const target=opponent(m,me,a.target).id;
    const available=leads(m,me,target);
    if(a.type==='compare'){
      requireGame(!m.comparisons[me][target],'You already compared this opponent.',409);
      const fact=selectComparison(available.comparisons,io.recentComparisons(me,m.category));
      requireGame(fact,'Your clues already cover every useful comparison with this opponent.',409);
      m.comparisons[me][target]=fact.text;
      ((m.comparisonFacts??={})[me]??={})[target]=fact;
      io.rememberComparison(me,m.category,fact.family);
    }else{
      requireGame(!m.investigated.includes(me),'Your free investigation is spent.',409);
      const lead=available.investigations[0];
      requireGame(lead,'No private clue narrows this opponent’s identity further. Your investigation is still available.',409);
      give(m,me,target,lead.index);m.investigated.push(me);
    }
    return;
  }
  if(a.type==='offer'){
    const target=opponent(m,me,a.target),n=integer(a.index,0,4);
    requireGame(m.trades[me]<m.capacity-1&&m.trades[target.id]<m.capacity-1&&!knows(m,target.id,me,n),'This exchange is unavailable.',409);
    requireGame(m.offers.length<80&&!m.offers.some(o=>o.from===me&&o.to===target.id&&['open','countered'].includes(o.status)),'An offer is already outstanding or the room offer limit was reached.',409);
    const o:Offer={id:randomUUID(),from:me,to:target.id,index:n,status:'open'};m.offers.push(o);
    if(target.bot){o.counter=pick(remain(m,me,target.id));o.status='countered';}return;
  }
  if(['accept','confirm','decline','cancelOffer'].includes(a.type)){
    const o=m.offers.find(o=>o.id===a.offer);requireGame(o&&['open','countered'].includes(o.status),'This exchange has closed.',409);
    if(a.type==='cancelOffer'){requireGame(o.from===me,'Only the sender can cancel.',403);o.status='cancelled';return;}
    if(a.type==='decline'){requireGame(o.to===me||o.from===me,'This is not your offer.',403);o.status='declined';return;}
    if(a.type==='accept'){requireGame(o.to===me&&o.status==='open','This offer is not awaiting your response.',403);o.counter=integer(a.index,0,4);requireGame(!knows(m,o.from,me,o.counter),'Choose a clue they have not learned.',409);o.status='countered';if(player(m,o.from).bot)trade(m,o);return;}
    requireGame(o.from===me&&o.status==='countered','This offer is not awaiting your confirmation.',403);trade(m,o);return;
  }
  if(a.type==='list'){
    const subject=player(m,a.subject).id,n=integer(a.index,0,4),price=integer(a.price,RULES.saleMin,RULES.saleMax);
    requireGame(price%RULES.saleStep===0 && knows(m,me,subject,n)&&m.choices[subject]!==n,'Choose an owned private clue and a valid price.');
    requireGame(m.seats.some(p=>p.id!==me&&!knows(m,p.id,subject,n)),'Every eligible buyer knows this clue.',409);
    requireGame(m.listings.length<80&&!m.listings.some(l=>l.active&&l.seller===me&&l.subject===subject&&l.index===n),'Offer already listed or listing limit reached.',409);
    const l:Listing={id:randomUUID(),seller:me,subject,index:n,price,buyers:[],active:true};m.listings.push(l);
    const bot=m.seats.find(p=>p.bot&&p.id!==me&&!knows(m,p.id,subject,n)&&io.balance(p.wallet)>=price);if(bot)buy(m,bot,l,io);return;
  }
  const listing=m.listings.find(l=>l.id===a.listing);
  if(a.type==='buy'){requireGame(listing,'Offer unavailable.',404);buy(m,s,listing,io);return;}
  if(a.type==='cancelListing'){requireGame(listing?.seller===me&&listing.active,'Offer unavailable.',409);listing.active=false;return;}
  requireGame(false,'Unknown room action.');
}
export function view(m:Match,me:string,at:number,balance:number) {
  const self=player(m,me),visible=!!m.deck&&(self.opened||m.phase!=='CARD_REVEAL');
  const safeClue=(id:string,n:number)=>({index:n,text:clue(m,id,n).text,weight:clue(m,id,n).weight,public:m.revealed&&m.choices[id]===n});
  const identity=visible?card(m,me):null;
  const intel=Object.fromEntries(m.seats.filter(p=>p.id!==me).map(p=>[p.id,m.deck?[0,1,2,3,4].filter(n=>knows(m,me,p.id,n)).map(n=>safeClue(p.id,n)):[]]));
  return {code:m.code,mode:m.mode,category:m.category,capacity:m.capacity,phase:m.phase,version:m.version,deadline:m.deadline,now:at,me,balance,commitment:m.commit?.digest,
    players:m.seats.map(({id,name,ready,bot,opened,forfeited})=>({id,name,ready,bot,opened,forfeited,submitted:!!m.guesses[id]})),
    own:identity?{id:identity.id,name:identity.name,symbol:identity.symbol,image:identity.image,clues:identity.clues.map((_,n)=>safeClue(me,n))}:null,
    openingChoice:m.choices[me]??null,intel,pool:m.deck?.pool.map(({id,name,symbol,image})=>({id,name,symbol,image}))??[],boards:m.boards[me],comparisons:m.comparisons[me],
    offers:m.offers.filter(o=>o.from===me||o.to===me).map(o=>({id:o.id,from:o.from,to:o.to,status:o.status,weight:clue(m,o.from,o.index).weight,counterWeight:o.counter===undefined?null:clue(m,o.to,o.counter).weight,...(o.from===me?{index:o.index}:{})})),
    listings:m.listings.filter(l=>l.seller===me||l.buyers.includes(me)||(l.active&&!knows(m,me,l.subject,l.index))).map(l=>({id:l.id,seller:l.seller,subject:l.subject,weight:clue(m,l.subject,l.index).weight,price:l.price,bought:l.buyers.includes(me),active:l.active,...(l.seller===me?{index:l.index}:{})})),
    leads:m.phase==='INVESTIGATION'?Object.fromEntries(m.seats.filter(p=>p.id!==me).map(p=>{
      const options=leads(m,me,p.id);
      return [p.id,{investigate:!m.investigated.includes(me)&&options.investigations.length>0,compare:options.comparisons.length>0}];
    })):undefined,
    used:{investigation:m.investigated.includes(me),comparisons:Object.keys(m.comparisons[me]),exchanges:m.trades[me]},muted:m.muted[me],
    chat:m.chat.filter(c=>!m.muted[me].includes(c.from)),result:m.result?{...m.result,dealProof:{...m.commit,payload:dealPayload(m)}, comparisonEvidence:m.comparisonFacts?.[me]??{},evidence:m.deck!.pool.filter(c=>Object.values(m.cards).includes(c.id)).map(c=>({id:c.id,name:c.name,sourceUrl:c.sourceUrl,observedAt:c.observedAt,history:c.fieldNotes?.history,solanaPool:c.fields.sol_pool==='yes'?c.contract:undefined,clues:c.clues})),predictions:m.guesses}:null,
    source:m.deck?.source??'',asOf:m.deck?.asOf??''};
}
