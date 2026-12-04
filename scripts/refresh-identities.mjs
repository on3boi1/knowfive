// Run with Node --env-file=.dev.vars. This writes derived, versioned profiles and an import file under .local.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {identityProfile} from '../src/data/identity-facts.ts';
import {coinRows} from '../src/data/provider.ts';
const root='.local/identities';await mkdir(root,{recursive:true});await mkdir('web/public/identities',{recursive:true});
const key=process.env.COINGECKO_PRO_API_KEY;if(!key)throw Error('CoinGecko Pro key missing');
const now=new Date().toISOString(),headers={'x-cg-pro-api-key':key,Accept:'application/json'};
async function get(path){
 for(let i=0;i<3;i++){
 const r=await fetch('https://pro-api.coingecko.com/api/v3'+path,{headers,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(r.ok)return r.json();if(r.status!==429&&r.status<500)throw Error('CoinGecko HTTP '+r.status);
 await delay(Math.max(1500,Math.min(60000,(Number(r.headers.get('retry-after'))||4)*1000)));
 }throw Error('CoinGecko temporarily unavailable');
}
let cache={};try{cache=JSON.parse(await readFile(root+'/cache.json','utf8'))}catch{}
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const sql=[],hero={};
for(const [category,pool] of Object.entries({cryptocurrencies:'',memecoins:'meme-token',protocols:'layer-1',nfts:''})){
 const nft=category==='nfts';const rows=await get(nft?'/nfts/markets?order=market_cap_usd_desc&per_page=64&page=1':'/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=80&page=1&sparkline=false&price_change_percentage=7d'+(pool?'&category='+pool:''));
 if(nft)await writeFile(root+'/nft-descriptions.json',JSON.stringify(rows));
 const assets=coinRows(rows,Date.now(),nft);const profiles={};
 for(let i=0;i<assets.length;i+=3){
 await Promise.all(assets.slice(i,i+3).map(async a=>{
 const k=(nft?'nft/':'coins/')+a.id;
 if(!cache[k]||Date.parse(cache[k].observedAt)<Date.now()-86400000*14){
 const raw=nft?rows.find(x=>x.id===a.id):await get('/coins/'+encodeURIComponent(a.id)+'?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false');
 if(raw.id!==a.id)throw Error('Catalog ID mismatch');cache[k]=identityProfile(raw,nft,now);}
 profiles[a.id]=cache[k];if(['solana','cryptopunks'].includes(a.id)){const p=profiles[a.id];hero[a.id]={id:a.id,name:a.name,symbol:a.symbol,image:p.image,category,sourceUrl:p.sourceUrl,asOf:p.observedAt,fields:p.fields}}
 }));await writeFile(root+'/cache.json',JSON.stringify(cache));if(!nft)await delay(100);
 }
 await writeFile(root+'/'+category+'.json',JSON.stringify({assets:assets.map(a=>({...a,image:profiles[a.id].image||a.image,fields:{...a.fields,...profiles[a.id].fields}})),category,id:category+'-'+now,source:'CoinGecko Pro API',asOf:now,endpoints:[],expiresAt:Date.now()+3600000}));
 if(!nft)sql.push('INSERT INTO data_identity_catalog(category,profiles,updated_at) VALUES('+quote(category)+','+quote(JSON.stringify(profiles))+','+Date.now()+') ON CONFLICT(category) DO UPDATE SET profiles=excluded.profiles,updated_at=excluded.updated_at;');
 console.log(category,assets.length,'identities');
}
await writeFile(root+'/seed.sql',sql.join('\n'));
for(const c of Object.values(hero)){
 if(!c.image)continue;const r=await fetch(c.image,{redirect:'error'});if(!r.ok)throw Error('Hero artwork HTTP '+r.status);
 await writeFile(root+'/'+c.id+'.image',Buffer.from(await r.arrayBuffer()));
}
await writeFile(root+'/gallery.json',JSON.stringify(hero,null,2));

