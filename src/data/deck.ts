import {predicates,type Predicate} from './predicates.ts';
import { DataError } from './provider.ts';
import type { Card, CategoryId, Clue, Deck, FieldValue, Observation, Snapshot } from './types.ts';

const count=(mask:number)=>{let n=0;while(mask){mask&=mask-1;n++;}return n;};
function letters(text:string) { return [...text.normalize('NFKD').toUpperCase()].filter(c=>/\p{Letter}/u.test(c)); }
function facts(row:Observation):Record<string,FieldValue> {
  const chars=letters(row.name);
  return {...row.fields,word_count:row.name.trim().split(/\s+/).length,name_length:chars.length,symbol_length:[...row.symbol].length,
    name_first:chars[0]??'',name_last:chars.at(-1)??'',prefix:chars.slice(0,2).join(''),symbol_first:[...row.symbol][0]??''};
}
function weighted(p:Predicate,n:number):number {
  return 1+Math.round(4*Math.log2(n/p.k)/Math.log2(n));
}
function makeCard(index:number,bank:Predicate[],pool:Observation[],fields:Record<string,FieldValue>,category:CategoryId):{card:Card;eligible:boolean} {
  const bit=1<<index,n=pool.length,options=bank.filter(p=>(p.affirmed&bit)&&!p.text.toLowerCase().includes(pool[index].name.toLowerCase())), picks:Predicate[]=[];
  // Prefer two distinct, independently meaningful facts that leave 2–3 actual decoys together.
  let best=Infinity;
  for(const a of options) {
    if(a.k<Math.ceil(n/2)||a.k>=n)continue;
    for(const b of options) {
      if(b===a||a.field===b.field||a.mask===b.mask||b.k>a.k)continue;
      const remaining=count(a.mask&b.mask);
      if(remaining!==3 && remaining!==4)continue;
      const cost=4*(a.penalty+b.penalty)+Math.abs(a.k-n*.72)/n+Math.abs(b.k-n*.42)/n;
      if(cost<best){best=cost;picks[0]=a;picks[1]=b;}
    }
  }
  const hasDecoys=picks.length===2;
  let mask=picks.reduce((m,p)=>m&p.mask,(1<<n)-1);
  for(let i=picks.length;i<5;i++) {
    let winner:Predicate|undefined,score=Infinity;
    const wanted=[.7,.5,.4,.25,.08][i]*n;
    for(const p of options) {
      if(picks.some(other=>other.mask===p.mask||other.text===p.text||other.field===p.field&&['rank','supply','holders','ownership_ratio','ath_year','event_year','genesis','symbol_length'].includes(p.field)))continue;
      if(picks.some(q=>q.rule===p.rule&&(['ecosystem','primary_chain','contract_chain'].includes(p.field)&&['ecosystem','primary_chain','contract_chain'].includes(q.field)||q.field===p.field)))continue;
      if(weighted(p,n)<=2&&picks.some(q=>weighted(q,n)<=2&&count(q.mask&p.mask)<2))continue;
      const lexical=(f:string)=>['name_first','name_last','symbol_first','word_count','symbol_length'].includes(f);
      if(lexical(p.field)&&picks.filter(q=>lexical(q.field)).length>=2)continue;
      const overlap=count(mask&p.mask);
      const cost=(i===4 && overlap!==1?1000:0)+(i<4&&mask!==bit&&overlap===1?5:0)
        +Math.abs(p.k-wanted)/n + p.penalty*.85 + (picks.some(q=>q.field===p.field)?1.4:0)
        +(mask!==bit&&overlap===count(mask)?.65:0);
      if(cost<score){score=cost;winner=p;}
    }
    if(!winner)break;
    picks.push(winner);mask&=winner.mask;
  }
  const a=pool[index];
  const clues:Clue[]=picks.map((p,j)=>({id:'c'+(j+1),text:p.text,field:p.field,rule:p.rule,weight:weighted(p,n),
    evidence:{value:fields[p.field],matched:p.k,candidates:n,bits:Math.log2(n/p.k),
      matches:pool.filter((_,k)=>p.mask&(1<<k)).map(v=>v.id),sourceUrl:a.fieldNotes?.[p.field]?.startsWith('https://')?a.fieldNotes[p.field]:a.sourceUrl,observedAt:a.observedAt,
      ...(a.fieldNotes?.[p.field]?{detail:a.fieldNotes[p.field]}:{})}}));
  const meaningful=clues.filter(cl=>!['name_first','name_last','symbol_first','symbol_length','word_count'].includes(cl.field)).length;
  const valid=meaningful>=3 && clues.length===5 && mask===bit && new Set(clues.map(c=>c.weight)).size>=2;
  return {card:{...a,category,clues},eligible:valid&&hasDecoys};
}
function randomStream() {
  let buf=new Uint32Array(0),cursor=0;
  return (n:number)=>{
    const cutoff=0x100000000-(0x100000000%n);
    let x:number;
    do{if(cursor===buf.length){buf=crypto.getRandomValues(new Uint32Array(64));cursor=0;}x=buf[cursor++];}while(x>=cutoff);
    return x%n;
  };
}
function shuffled<T>(values:T[],draw:(n:number)=>number):T[] {
  const result=[...values];
  for(let i=result.length-1;i>0;i--){const j=draw(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
function distance(a:Observation,b:Observation):number {
  // Neighbours share a real use, chain or historical setting; a similar price is incidental.
  const themes=['sector','ecosystem','consensus','primary_chain','network','collection_medium','collection_use','collection_platform','event_project','event_type','event_theme','genre','country','sport','continent'];
  let overlap=0, compared=0;
  for(const field of themes){
    const tokens=(v:FieldValue|undefined)=>Array.isArray(v)?v:typeof v==='string'?[v]:[];
    const x=tokens(a.fields[field]), y=tokens(b.fields[field]);
    if(!x.length||!y.length)continue;
    const shared=x.filter(t=>y.includes(t)).length;
    overlap+=shared/new Set([...x,...y]).size;compared++;
  }
  return compared?1-overlap/compared:1;
}
function selectDeck(snapshot:Snapshot,capacity:2|3):Deck|null {
  const size=capacity===2?10:capacity===3?20:0;
  if(!size || snapshot.assets.length<size || new Set(snapshot.assets.map(a=>a.id)).size!==snapshot.assets.length)
    throw new DataError('DATA_QUALITY','This catalog cannot form a complete, unique answer pool.');
  const draw=randomStream(), randomized=shuffled(snapshot.assets,draw);
  // Seed a deal with identities that have recorded story or classification evidence.
  const documented=randomized.filter(c=>Object.keys(c.fields).some(f=>f.startsWith('collection_')||f.endsWith('_story')||f==='project_history'||f==='event_change'));
  const seeds=[...documented,...randomized.filter(c=>!documented.includes(c))].slice(0,capacity), group=new Set(seeds);
  for(const anchor of seeds) {
    const nearest=randomized.filter(a=>!group.has(a)).map(a=>({a,d:distance(a,anchor)})).sort((a,b)=>a.d-b.d).slice(0,2);
    for(const {a} of nearest)group.add(a);
  }
  for(const item of randomized){if(group.size>=size)break;group.add(item);}
  const pool=shuffled([...group],draw), rows=pool.map(facts), bank=predicates(rows,snapshot.category);
  const results=pool.map((_,i)=>makeCard(i,bank,pool,rows[i],snapshot.category));
  const eligible=results.filter(r=>r.eligible);
  if(eligible.length<capacity)return null;
  const assigned=shuffled(eligible,draw).slice(0,capacity).map(r=>r.card.id);
  return {id:snapshot.id,category:snapshot.category,asOf:snapshot.asOf,source:snapshot.source,pool:results.map(r=>r.card),assigned};
}
export function buildDeck(snapshot:Snapshot,capacity:2|3):Deck {
  for(let i=0;i<8;i++){const deck=selectDeck(snapshot,capacity);if(deck)return deck;}
  throw new DataError('DATA_QUALITY','This category could not form a fair pack. Try a fresh deal.');
}
