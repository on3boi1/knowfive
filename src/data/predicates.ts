import type {CategoryId,FieldValue} from './types.ts';
export type Predicate={field:string;text:string;rule:string;mask:number;affirmed:number;k:number;penalty:number};
const plural=(n:number,one:string)=>n+' '+one+(n===1?'':'s');
const word=(v:string)=>v.replaceAll('_',' ');
const listContains=(v:FieldValue|undefined,needle:string)=>Array.isArray(v)?v.includes(needle):v===needle;
const culture=['music','movies','sports','general'];
export function predicates(rows:Record<string,FieldValue>[],category:CategoryId):Predicate[]{
 const bank:Predicate[]=[],seen=new Set<string>(),n=rows.length;
 const movie=category==='movies',person=['music','sports'].includes(category),nft=category==='nfts',crypto=!culture.includes(category);
 const party=movie?'The title':person?'The name':'Its name';
 function add(field:string,rule:string,text:string,test:(v:FieldValue|undefined)=>boolean,penalty=0){
 let mask=0,affirmed=0,k=0;
 const partial=['genesis','rank','holders','ownership_ratio','ath_year','consensus','hashing','primary_chain'];
 for(let i=0;i<n;i++){
   const value=rows[i][field],fits=test(value);
   if(fits)affirmed|=1<<i;
   if(fits||(value===undefined&&partial.includes(field))){mask|=1<<i;k++}
 }
 const key=field+':'+mask+':'+affirmed;if(!affirmed||k===n||seen.has(key))return;
 seen.add(key);bank.push({field,rule,text,mask,affirmed,k,penalty});
 }
 const lens:Record<string,string>={mining:'The change mattered directly to miners.',transactions:'It changed how the network handles transactions.',validators:'Validators were at the heart of this milestone.',trading:'It changed how traders could swap assets.',stablecoins:'It involved a token designed to track a fiat currency.',governance:'It gave holders a say in the protocol.',scaling:'It addressed how much activity a network can handle.'};
 const events:Record<string,string>={'network launch':'A blockchain went live.','protocol launch':'A new protocol version went live.','protocol upgrade':'An existing network changed its rules.','issuance change':'It changed how many new coins were issued.','token launch':'A token entered circulation.','token distribution':'Tokens were distributed to eligible users.','token announcement':'A new token was announced.'};
 const sectorFacts:Record<string,string>={
 'layer-one blockchains':'It belongs to a base-layer blockchain.','layer-two scaling':'Its project helps another blockchain handle more activity.',
 'stablecoins':'It aims to keep a stable reference value.','decentralized exchanges':'Its project lets users swap assets without a central exchange.',
 'liquid staking':'Its project lets staked assets stay useful elsewhere.','privacy coins':'Its design puts private payments first.',
 'exchange tokens':'It belongs to a crypto exchange’s token ecosystem.','payments':'Payments are one of its main uses.',
 'oracles':'Its project brings outside data to smart contracts.','dog-themed coins':'Its identity draws on dog culture.',
 'cat-themed coins':'Its identity draws on cat culture.','frog-themed coins':'A frog is part of its identity.',
 'blockchain gaming':'It is tied to blockchain games.','memecoins':'Internet culture is part of its identity.',
 'real-world assets':'Its project connects real-world assets with crypto.','decentralized finance':'It belongs to the decentralized finance sector.'};
 const templates:Record<string,(v:string)=>string>={
 event_project:v=>'This milestone is part of '+v+'’s history.',
 event_type:v=>events[v]||'It involved a '+v+'.',event_theme:v=>lens[v]||'The milestone concerned '+v+'.',
 event_change:v=>v,event_era:v=>v==='2020s'?'It took place in the 2020s.':'It happened before 2020.',
 country:v=>movie?'One of its countries of origin is '+v+'.':category==='sports'?'Look for an athlete with citizenship in '+v+'.':'This musician holds citizenship in '+v+'.',
 birthplace:v=>'The birthplace on record is '+v+'.',
 genre:v=>movie?'This film belongs on a list of '+v.replace(/ films?$/i,'')+' titles.':'You can hear '+v+' in this artist’s work.',
 instrument:v=>v==='voice'?'The human voice is one of this artist’s instruments.':'Their instrument credits include '+v+'.',
 sport:v=>'Their sporting career includes '+v.replace('association football','football')+'.',
 position:v=>'They have played as a '+v+'.',
 director:v=>'Look behind the camera for '+v+'.',
 language:v=>movie?'One of the original languages is '+v+'.':v+' is an official language here.',
 continent:v=>'Find this country in '+v+'.',capital:v=>v+' is one of its capitals.',currency:v=>'Its currency is the '+v+'.',
 consensus:v=>'Its network uses '+v+'.',hashing:v=>'Miners know the '+v+' hashing algorithm from this network.',
 ecosystem:v=>'It belongs to the '+v+' ecosystem.',sector:v=>sectorFacts[v]||'CoinGecko groups it with '+v+'.',

 project_history:v=>v,issuance_story:v=>v,utility_story:v=>v,origin_story:v=>v,collection_edition:v=>v,collection_medium:v=>v,collection_subject:v=>v,collection_use:v=>v,collection_mechanic:v=>v,collection_process:v=>v,collection_platform:v=>v,collection_history:v=>v,
 contract_chain:v=>'A version of this token can be held on '+v+'.',
 primary_chain:v=>'Its home chain is '+v+'.',
 network:v=>'Its collection contract lives on '+word(v)+'.',denomination:v=>'The collection’s native floor price is quoted in '+v+'.',
 name_first:v=>party+' starts with '+v+'.',name_last:v=>party+' ends in '+v+'.',
 symbol_first:v=>'The ticker begins with '+v+'.',
 };
 for(const [field,render] of Object.entries(templates)){
 if((crypto&&['name_first','name_last','symbol_first'].includes(field))||(!crypto&&field==='symbol_first'))continue;
 const terms=new Set(rows.flatMap(r=>{const v=r[field];return Array.isArray(v)?v:typeof v==='string'?[v]:[]}));
 for(const term of terms)if(term&&term.length<=130&&!(field==='sector'&&['consensus protocols','smart-contract platforms'].includes(term))&&!(field==='ecosystem'&&/portfolio|capital|ventures|binance alpha/i.test(term)))add(field,'includes '+JSON.stringify(term),render(term),v=>listContains(v,term),['name_first','name_last','symbol_first'].includes(field)?4:field==='contract_chain'?.95:0);
 }
 function numberTest(field:string,rule:string,text:string,test:(v:number)=>boolean,penalty=0){add(field,rule,text,v=>typeof v==='number'&&test(v),penalty)}
 if(movie||person){
 const title=movie?'Its earliest recorded release was':'This player was born'.replace('player',category==='music'?'artist':'athlete');
 for(const decade of new Set(rows.map(r=>Math.floor(Number(r.year)/10)*10).filter(Number.isFinite))){
 numberTest('year','decade = '+decade,title+' in the '+decade+'s.',y=>y>=decade&&y<decade+10);
 numberTest('year','year < '+decade,title+' before '+decade+'.',y=>y<decade);
 }
 }
 if(category==='events'){
 for(const y of [2015,2018,2020,2022,2024])numberTest('event_year','year < '+y,'It had already happened by the start of '+y+'.',v=>v<y);
 for(const y of new Set(rows.map(r=>Number(r.event_year))))numberTest('event_year','year = '+y,'The year was '+y+'.',v=>v===y,1);
 }
 if(crypto&&category!=='events'){
 for(const year of [2010,2015,2020,2022])numberTest('genesis','genesis < '+year,'The project was already around before '+year+'.',v=>v<year);
 if(nft){
 for(const [threshold,text] of [[.5,'There was at least one holder address for every two items.'],[.25,'There were fewer holder addresses than a quarter of the item count.']] as const)
 numberTest('ownership_ratio',String(threshold),text,v=>threshold===.5?v>=threshold:v<threshold,1.15);
 for(const count of [500,2000,5000]){
 numberTest('holders','holders <= '+count,'At most '+count.toLocaleString('en')+' different addresses held a piece of this collection.',v=>v>0&&v<=count,1.4);
 numberTest('holders','holders > '+count,'More than '+count.toLocaleString('en')+' different addresses held an item from this collection.',v=>v>count,1.4);
 }
 for(const size of [1000,5000,10000,20000]){numberTest('supply','supply <= '+size,'There were at most '+size.toLocaleString('en')+' items when this pack was sealed.',v=>v<=size,1);
 numberTest('supply','supply > '+size,'There were more than '+size.toLocaleString('en')+' items when this pack was sealed.',v=>v>size,1)}
 }else{
 for(const y of [2018,2021,2024])numberTest('ath_year','peak before '+y,'Its all-time price record still dates back to before '+y+'.',v=>v<y,1.2);
 for(const rank of [10,50,100,250,500]){
 numberTest('rank','rank > '+rank,'It was outside the top '+rank+' cryptoassets by market cap at the deal.',v=>v>rank,1.8);
 }
 for(const units of [1e6,1e9,1e12]){
 const label=units===1e6?'a million':units===1e9?'a billion':'a trillion';
 numberTest('supply','circulating >= '+units,'At least '+label+' units were already in circulation.',v=>v>=units,1.65);
 numberTest('supply','circulating < '+units,'Fewer than '+label+' units were in circulation.',v=>v<units,1.65);
 }
 for(const rank of [10,25,50,100,250,500])numberTest('rank','rank <= '+rank,'It sat among the '+rank+' largest cryptoassets by market cap when this pack was sealed.',v=>v<=rank,2);
 }
 }
 if(category==='general')for(const km of [100000,500000,1000000]){numberTest('area','area > '+km,'Its area exceeds '+km.toLocaleString('en')+' square kilometres.',v=>v>km,1);
 numberTest('area','area <= '+km,'Its area fits within '+km.toLocaleString('en')+' square kilometres.',v=>v<=km,1)}
 if(!crypto)for(const k of [1,2,3])numberTest('word_count','words = '+k,party+' is '+(k===1?'a single word':k+' words long')+'.',v=>v===k,2);
 return bank;
}
