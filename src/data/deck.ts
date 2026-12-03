import { DataError } from './provider.ts';
import type { Card, CategoryId, Clue, Deck, FieldValue, Observation, Snapshot } from './types.ts';

const numericNames:Record<string,string> = {
  cap:'market capitalization in USD',price:'price in USD',volume:'24-hour trading volume in USD',
  supply:'circulating supply',total_supply:'total supply',rank:'CoinGecko market-cap rank',
  change:'24-hour percentage change',week:'seven-day percentage change',ath_distance:'percentage change from its all-time high',
  ath_year:'year of its recorded all-time high',circulation:'percentage of total supply in circulation',
  holders:'number of distinct holder addresses',sales:'number of sales in the preceding day',
  area:'area in square kilometres',name_length:'number of letters in its English name',symbol_length:'number of characters in its symbol',
};
const membership:Record<string,(v:string)=>string> = {
  country:v=>'Wikidata lists '+v+' as a country of citizenship.',
  genre:v=>'A listed genre is '+v+'.',instrument:v=>'A listed instrument is '+v+'.',
  birthplace:v=>'The recorded birthplace is '+v+'.',sport:v=>'A listed sport is '+v+'.',
  position:v=>'A listed playing position is '+v+'.',director:v=>'A credited director is '+v+'.',
  language:v=>'A listed original language is '+v+'.',continent:v=>'Wikidata places this country in '+v+'.',
  capital:v=>'A listed capital is '+v+'.',currency:v=>'A listed currency is '+v+'.',
  network:v=>'Its NFT contract is on '+v+'.',
  trending:v=>v==='on'?'It appeared on the captured CoinGecko trending-coin list.':'It was outside the captured CoinGecko trending-coin list.',
  sol_week:v=>'Its seven-day price change was '+v+' SOL’s sampled seven-day return.',
  sol_pool:()=>'Its canonical token ID appeared in a captured top Solana pool.',
  nft_week:v=>'Its floor price was '+v+' the reference collection’s seven-day median USD floor.',
  name_first:v=>'Its English name begins with “'+v+'”.',name_last:v=>'Its English name ends with “'+v+'”.',
  symbol_first:v=>'Its card symbol starts with “'+v+'”.',
  prefix:v=>'The first two letters of its English name are “'+v+'”.',
};
const has=(xs:FieldValue|undefined, value:string)=>Array.isArray(xs)?xs.includes(value):xs===value;
const count=(mask:number)=>{let n=0;while(mask){mask&=mask-1;n++;}return n;};
function letters(text:string) { return [...text.normalize('NFKD').toUpperCase()].filter(c=>/\p{Letter}/u.test(c)); }
function facts(row:Observation):Record<string,FieldValue> {
  const chars=letters(row.name);
  return {...row.fields,name_length:chars.length,symbol_length:[...row.symbol].length,
    name_first:chars[0]??'',name_last:chars.at(-1)??'',prefix:chars.slice(0,2).join(''),symbol_first:[...row.symbol][0]??''};
}
function keyMetric(category:CategoryId):string {
  return category==='general'?'area':['sports','music','movies'].includes(category)?'year':category==='nfts'?'supply':'cap';
}
function metricName(field:string,category:CategoryId):string {
  if(field==='year')return category==='movies'?'earliest listed release year':'birth year';
  if(category==='nfts' && field==='supply')return 'collection supply';
  if(category==='nfts' && field==='price')return 'floor price in USD';
  if(category==='nfts' && field==='change')return '24-hour floor-price change in percent';
  return numericNames[field]??field;
}
function printed(value:number):string {
  for(const [factor,unit] of [[1e12,' trillion'],[1e9,' billion'],[1e6,' million'],[1e3,' thousand']] as const) {
    if(Math.abs(value)>=factor && Number.isInteger(value/(factor/100)))return String(Number((value/factor).toPrecision(5)))+unit;
  }
  return String(value);
}
interface Predicate {field:string;text:string;rule:string;mask:number;k:number;penalty:number;}
function predicates(rows:Record<string,FieldValue>[],category:CategoryId) {
  const bank:Predicate[]=[], distinct=new Set<string>(), n=rows.length;
  const all=(1<<n)-1;
  function add(field:string, rule:string,text:string,test:(v:FieldValue|undefined)=>boolean,penalty=0) {
    let mask=0;for(let i=0;i<n;i++)if(test(rows[i][field]))mask|=1<<i;
    const signature=field+':'+mask;
    if(!mask||mask===all||distinct.has(signature))return;
    distinct.add(signature);
    bank.push({field,text,rule,mask,k:count(mask),penalty});
  }
  const fields=new Set(rows.flatMap(row=>Object.keys(row)));
  for(const field of fields) {
    const values=rows.map(r=>r[field]);
    if(values.some(v=>typeof v==='number')) {
      const nums=values.filter((v):v is number=>typeof v==='number'&&Number.isFinite(v)).sort((a,b)=>a-b);
      const uniq=[...new Set(nums)], title=metricName(field,category);
      const thresholds=new Set(nums.length>2 ? [nums[Math.floor(nums.length/4)],nums[Math.floor(nums.length/2)],nums[Math.floor(nums.length*3/4)]].map(v=>Number(v.toPrecision(2))):[]);
      const lex=field==='name_length'||field==='symbol_length';
      if(field==='year'||field==='ath_year') {
        thresholds.clear();
        for(const d of new Set(nums.map(n=>Math.floor(n/10)*10))) {
          add(field,'floor(value / 10) * 10 = '+d,'The '+title+' falls in the '+d+'s.',v=>typeof v==='number'&&Math.floor(v/10)*10===d);
          thresholds.add(d);
        }
      }
      if(['change','week','ath_distance'].includes(field))thresholds.add(0);
      if(field==='cap'){for(const x of [1e9,1e10,1e11])thresholds.add(x);}
      for(const cut of thresholds) {
        add(field,'value < '+cut,'Its '+title+' was below '+printed(cut)+'.',v=>typeof v==='number'&&v<cut,lex?4:1);
        add(field,'value >= '+cut,'Its '+title+' was at least '+printed(cut)+'.',v=>typeof v==='number'&&v>=cut,lex?4:1);
      }
      if(lex || field==='year' || field==='ath_year'||field==='rank')for(const x of uniq) {
        add(field,'value = '+x,'Its '+title+' was '+x+'.',v=>v===x,lex?4:1);
      }
      // Stable relative positions are true even for non-round upstream values. Tied
      // values always receive the same competition rank. Missing data never matches.
      if(field===keyMetric(category)) {
        const rank=new Map(uniq.map(v=>[v,1+nums.indexOf(v)]));
        for(const lo of new Set(rank.values())) {
          add(field,'ascending competition rank = '+lo,'Exactly '+(lo-1)+' other '+(lo===2?'identity has':'identities have')+' a lower '+title+' in this pool.',
            v=>typeof v==='number'&&rank.get(v)===lo,3);
          for(const width of [3,4,Math.ceil(n/2)]) {
            const hi=Math.min(lo+width-1,n);
            if(hi-lo<2)continue;
            add(field,'ascending competition rank in ['+lo+','+hi+']','By '+title+' it ranks '+lo+'–'+hi+' in this pool, lowest first.',
              v=>typeof v==='number'&&rank.get(v)!>=lo&&rank.get(v)!<=hi,3);
          }
        }
      }
    } else {
      const spell=membership[field];if(!spell)continue;
      const terms=new Set(values.flatMap(v=>typeof v==='string'?[v]:Array.isArray(v)?v:[]));
      for(const value of terms) {
        const text=category==='movies' && field==='country'?'A listed country of origin is '+value+'.':
          category==='general' && field==='language'?'A listed official language is '+value+'.':spell(value);
        add(field,'includes '+JSON.stringify(value),text,v=>has(v,value),['name_first','name_last','prefix','symbol_first'].includes(field)?6:0);
      }
    }
  }
  return bank;
}
function weighted(p:Predicate,n:number):number {
  return 1+Math.round(4*Math.log2(n/p.k)/Math.log2(n));
}
function makeCard(index:number,bank:Predicate[],pool:Observation[],fields:Record<string,FieldValue>,category:CategoryId):{card:Card;eligible:boolean} {
  const bit=1<<index,n=pool.length,options=bank.filter(p=>p.mask&bit), picks:Predicate[]=[];
  // Prefer two distinct, independently meaningful facts that leave 2–3 actual decoys together.
  let best=Infinity;
  for(const a of options) {
    if(a.k<Math.ceil(n/2)||a.k>=n)continue;
    for(const b of options) {
      if(b===a||a.field===b.field)continue;
      const remaining=count(a.mask&b.mask);
      if(remaining!==3 && remaining!==4)continue;
      const cost=a.penalty+b.penalty+Math.abs(a.k-n*.72)/n+Math.abs(b.k-n*.42)/n;
      if(cost<best){best=cost;picks[0]=a;picks[1]=b;}
    }
  }
  const hasDecoys=picks.length===2;
  let mask=picks.reduce((m,p)=>m&p.mask,(1<<n)-1);
  for(let i=picks.length;i<5;i++) {
    let winner:Predicate|undefined,score=Infinity;
    const wanted=[.7,.5,.4,.25,.08][i]*n;
    for(const p of options) {
      if(picks.includes(p) || picks.some(other=>other.text===p.text))continue;
      const overlap=count(mask&p.mask);
      const cost=(i===4 && overlap!==1?1000:0)+(i<4&&mask!==bit&&overlap===1?5:0)
        +Math.abs(p.k-wanted)/n + p.penalty/15 + (picks.some(q=>q.field===p.field)?1.4:0)
        +(picks.some(q=>q.mask===p.mask)?1.5:0);
      if(cost<score){score=cost;winner=p;}
    }
    if(!winner)break;
    picks.push(winner);mask&=winner.mask;
  }
  const a=pool[index];
  const clues:Clue[]=picks.map((p,j)=>({id:'c'+(j+1),text:p.text,field:p.field,rule:p.rule,weight:weighted(p,n),
    evidence:{value:fields[p.field],matched:p.k,candidates:n,bits:Math.log2(n/p.k),
      matches:pool.filter((_,k)=>p.mask&(1<<k)).map(v=>v.id),sourceUrl:a.sourceUrl,observedAt:a.observedAt,
      ...(a.fieldNotes?.[p.field]?{detail:a.fieldNotes[p.field]}:{})}}));
  const valid=clues.length===5 && mask===bit && new Set(clues.map(c=>c.weight)).size>=2;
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
  let delta=0,count=0;
  for(const [k,value] of Object.entries(a.fields)) {
    const other=b.fields[k];
    if(typeof value==='number' && typeof other==='number') {
      const scale=k==='year'||k==='ath_year'?30:Math.max(1,Math.abs(value),Math.abs(other));
      delta+=Math.min(1,Math.abs(value-other)/scale);count++;
    } else if(Array.isArray(value)&&Array.isArray(other)) {
      delta+=value.some(v=>other.includes(v))?0:1;count++;
    } else if(typeof value==='string'&&typeof other==='string'){delta+=value===other?0:1;count++;}
  }
  return count?delta/count:1;
}
export function buildDeck(snapshot:Snapshot,capacity:2|3):Deck {
  const size=capacity===2?10:capacity===3?20:0;
  if(!size || snapshot.assets.length<size || new Set(snapshot.assets.map(a=>a.id)).size!==snapshot.assets.length)
    throw new DataError('DATA_QUALITY','This catalog cannot form a complete, unique answer pool.');
  const draw=randomStream(), randomized=shuffled(snapshot.assets,draw);
  const seeds=randomized.slice(0,capacity), group=new Set(seeds);
  for(const anchor of seeds) {
    const nearest=randomized.filter(a=>!group.has(a)).map(a=>({a,d:distance(a,anchor)})).sort((a,b)=>a.d-b.d).slice(0,3);
    for(const {a} of nearest)group.add(a);
  }
  for(const item of randomized){if(group.size>=size)break;group.add(item);}
  const pool=shuffled([...group],draw), rows=pool.map(facts), bank=predicates(rows,snapshot.category);
  const results=pool.map((_,i)=>makeCard(i,bank,pool,rows[i],snapshot.category));
  const eligible=results.filter(r=>r.eligible);
  if(eligible.length<capacity)throw new DataError('DATA_QUALITY','Too few identities have five distinguishing clues and two plausible alternatives.');
  const assigned=shuffled(eligible,draw).slice(0,capacity).map(r=>r.card.id);
  return {id:snapshot.id,category:snapshot.category,asOf:snapshot.asOf,source:snapshot.source,pool:results.map(r=>r.card),assigned};
}
export function compareCards(own:Card,opponent:Card):string {
  if(own.category!==opponent.category||own.id===opponent.id)throw new DataError('DATA_COMPARISON','A comparison needs different identities in the same category.');
  const field=keyMetric(own.category), a=own.fields[field],b=opponent.fields[field];
  if(typeof a!=='number'||typeof b!=='number')throw new DataError('DATA_COMPARISON','The captured data does not support this comparison.');
  const target=metricName(field,own.category);
  if(field==='year')return 'Their '+target+' is '+(b<a?'earlier than yours.':b>a?'later than yours.':'the same as yours.');
  return 'Their '+target+' is '+(b<a?'lower than yours.':b>a?'higher than yours.':'the same as yours.');
}
