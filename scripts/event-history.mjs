// Reproduce the optional historical context with the project’s authorized CoinGecko access.
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {eventAssets,eventCoins} from '../src/data/events.ts';
import {coinRows} from '../src/data/provider.ts';
const key=process.env.COINGECKO_PRO_API_KEY;if(!key)throw Error('Pro configuration is missing.');
const base='https://pro-api.coingecko.com/api/v3',headers={'x-cg-pro-api-key':key};
const resp=await fetch(base+'/coins/markets?vs_currency=usd&ids='+eventCoins.join(','),{headers,redirect:'error'});if(!resp.ok)throw Error('CoinGecko markets HTTP '+resp.status);
const when=new Date().toISOString(),assets=eventAssets(coinRows(await resp.json(),Date.now()));
const root='.local/identities';await mkdir(root,{recursive:true});
let previous={};try{previous=JSON.parse(await readFile(root+'/history.json','utf8'))}catch{}
const history={...previous};
for(const a of assets){
 if(history[a.id])continue;
 const date=a.fields.event_date,coin=a.fields.asset_id,path='/coins/'+coin+'/history?date='+date.split('-').reverse().join('-')+'&localization=false';
 const r=await fetch(base+path,{headers,redirect:'error'});
 if(r.status===429)throw Error('CoinGecko rate limit. Resume later using the saved context.');
 if(!r.ok)continue;const row=await r.json(),price=row?.market_data?.current_price?.usd;
 if(row.id!==coin||typeof price!=='number'||price<=0)continue;
 history[a.id]={text:'CoinGecko’s UTC daily snapshot for '+date+' recorded '+a.symbol+' at '+new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumSignificantDigits:6}).format(price)+'.',path,observedAt:when};
 await writeFile(root+'/history.json',JSON.stringify(history));
}
const sqlquote=v=>"'"+v.replaceAll("'","''")+"'";
await writeFile(root+'/history.sql',"INSERT INTO data_identity_catalog VALUES('events',"+sqlquote(JSON.stringify(history))+","+Date.now()+") ON CONFLICT(category) DO UPDATE SET profiles=excluded.profiles,updated_at=excluded.updated_at;");
await writeFile(root+'/events.json',JSON.stringify({id:'events-'+when,category:'events',source:'CoinGecko Pro API + project records',asOf:when,endpoints:[],expiresAt:Date.now()+3600000,assets}));
console.log(assets.length,'primary-source event identities;',Object.keys(history).length,'observed historical prices.');

