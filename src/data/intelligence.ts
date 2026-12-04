import type {Card, CategoryId, Clue, FieldValue} from './types.ts';

type Relation = 'less' | 'equal' | 'more';
type Statements = [less:string, equal:string, more:string];
type Dimension = {field:string; family:string; kind:'number'|'tags'; statements:Statements; tags?:string[]};
export type Comparison = {field:string; family:string; text:string; matches:string[]; before:number; after:number};

function order(field:string, family:string, less:string, equal:string, more:string):Dimension {
  return {field, family, kind:'number', statements:[less,equal,more]};
}
function shared(field:string, family:string, same:string, different:string, tags?:string[]):Dimension {
  return {field, family, kind:'tags', statements:[different,same,different],tags};
}
const launch=order('genesis','launch','Their project launched in an earlier year than yours.','Both projects launched in the same year.','Their project launched in a later year than yours.');
const peak=order('ath_year','peak','Their asset last set its price record in an earlier year than yours.','Both assets last set their price records in the same year.','Their asset last set its price record in a later year than yours.');
const supply=order('supply','supply','Fewer units of their currency were circulating at the deal.','Both currencies had the same circulating supply at the deal.','More units of their currency were circulating at the deal.');
const rank=order('rank','market size','Their asset ranked closer to first by market cap at the deal.','Both assets held the same market-cap rank at the deal.','Their asset ranked farther from first by market cap at the deal.');
const ecosystem=shared('ecosystem','ecosystem','CoinGecko lists an ecosystem that both projects belong to.','The two projects have no listed ecosystem in common.');
const chain=shared('primary_chain','platform','Both tokens have the same primary blockchain.','The two tokens have different primary blockchains.');
const consensus=shared('consensus','consensus','The networks share a listed consensus mechanism.','The networks use different listed consensus mechanisms.');
const sector=shared('sector','sector','Both projects share a listed use or sector.','The projects fall into different listed sectors.', ['stablecoins','liquid staking','privacy coins','payments','oracles','decentralized exchanges','blockchain gaming','exchange tokens','decentralized finance','real-world assets','artificial intelligence']);
const theme=shared('sector','theme','Both coins draw on the same animal theme.','The two coins draw on different animal themes.',['dog-themed coins','cat-themed coins','frog-themed coins']);
const dimensions:Partial<Record<CategoryId,Dimension[]>>={
  cryptocurrencies:[launch,chain,consensus,sector,ecosystem,peak,supply,rank],
  protocols:[launch,consensus,sector,ecosystem,chain,peak,rank],
  memecoins:[theme,chain,launch,ecosystem,peak,rank,supply],
  nfts:[
    shared('network','network','Both collections live on the same blockchain.','Their collection lives on a different blockchain from yours.'),
    shared('collection_medium','medium','Both collections share a visual medium.','The collections use different visual media.'),
    order('supply','supply','Their collection has fewer items than yours.','Both collections have the same number of items.','Their collection has more items than yours.'),
    order('holders','holders','Fewer distinct addresses held their collection at the deal.','The two collections had the same number of holder addresses at the deal.','More distinct addresses held their collection at the deal.'),
    order('price','floor','Their collection had the lower US-dollar floor at the deal.','Both collections had the same US-dollar floor at the deal.','Their collection had the higher US-dollar floor at the deal.')
  ],
  events:[
    order('event_time','date','Their event happened before yours.','The events happened on the same UTC day.','Their event happened after yours.'),
    shared('event_project','project','Both milestones belong to the same project.','Their milestone belongs to a different project.'),
    shared('event_type','type','Both events were the same kind of milestone.','The two events were different kinds of milestones.'),
    shared('event_theme','impact','Both events affected the same aspect of crypto.','The two events affected different aspects of crypto.'),
    shared('event_era','era','Both events fall on the same side of the start of 2020.','One event happened before 2020 and the other since then.')
  ]};
const country=order('area','area','Their country covers less land than yours.','Both countries have the same recorded area.','Their country covers more land than yours.');
const year=order('year','year','Their recorded year is earlier than yours.','Your recorded years match.','Their recorded year is later than yours.');
function relate(a:FieldValue|undefined,b:FieldValue|undefined,d:Dimension):Relation|undefined {
  if(d.kind==='number'){
    if(typeof a!=='number'||typeof b!=='number'||!Number.isFinite(a)||!Number.isFinite(b))return;
    return b<a?'less':b>a?'more':'equal';
  }
  const tags=(v:FieldValue|undefined)=>(Array.isArray(v)?v:typeof v==='string'?[v]:[]).filter(t=>t&&(!d.tags||d.tags.includes(t)));
  const own=tags(a),other=tags(b);
  if(own.length&&other.length)return own.some(t=>other.includes(t))?'equal':'less';
}
export function plausible(pool:Card[],own:string,clues:Clue[],comparison?:Comparison){
  return pool.filter(c=>c.id!==own&&clues.every(cl=>cl.evidence.matches.includes(c.id))&&(!comparison||comparison.matches.includes(c.id)));
}
// Unrecorded values remain possible for every outcome. An unknown field never proves a negative.
export function comparisonOptions(own:Card,target:Card,pool:Card[],remaining:Card[]):Comparison[]{
  if(own.category!==target.category||own.id===target.id||remaining.length<2)return [];
  const options:Comparison[]=[];
  for(const d of dimensions[own.category]??[own.category==='general'?country:year]){
    const value=own.fields[d.field],result=relate(value,target.fields[d.field],d);
    if(result===undefined)continue;
    const matches=pool.filter(c=>{const r=relate(value,c.fields[d.field],d);return r===undefined||r===result}).map(c=>c.id);
    const after=remaining.filter(c=>matches.includes(c.id)).length;
    if(!after||after>=remaining.length)continue;
    options.push({field:d.field,family:d.family,text:d.statements[result==='less'?0:result==='equal'?1:2],matches,before:remaining.length,after});
  }
  return options;
}
export function selectComparison(options:Comparison[],recent:string[]):Comparison|undefined {
  const choices=options.filter(o=>o.after>1);
  const ranked=(choices.length?choices:options).map(o=>{
    const last=recent.indexOf(o.family);
    // A roughly even split separates plausible alternatives and leaves room to play.
    const cost=Math.abs(o.after/o.before-.5)+(last<0?0:1.5/(last+1));
    return {o,cost,draw:crypto.getRandomValues(new Uint32Array(1))[0]};
  });
  return ranked.sort((a,b)=>a.cost-b.cost||a.draw-b.draw)[0]?.o;
}
export function investigationOptions(target:Card,known:number[],remaining:Card[]){
  return target.clues.flatMap((c,index)=>{
    if(known.includes(index)||known.some(i=>target.clues[i].text===c.text))return [];
    const after=remaining.filter(p=>c.evidence.matches.includes(p.id)).length;
    if(!after||after===remaining.length)return [];
    return [{index,after,cost:(after===1&&remaining.length>2?1:0)+Math.abs(after/remaining.length-.45)}];
  }).sort((a,b)=>a.cost-b.cost||a.index-b.index);
}
