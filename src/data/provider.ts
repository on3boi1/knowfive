import {enrichProjectHistory} from './project-history.ts';
import {eventAssets,eventCoins} from './events.ts';
import {identityProfile,mergeProfile,providerImage,type IdentityProfile} from './identity-facts.ts';
import type { CategoryId, DataEnvironment, FieldValue, Observation, Snapshot } from './types.ts';

const HOUR = 3600000;
const LIMIT = 64;
const FRESH = HOUR;
const MAX_AGE = 24 * HOUR;
// A single bounded catalog fetch can satisfy many rooms and all seats.
const pending = new Map<string,Promise<Snapshot>>();
const memory = new Map<string,{snap?: Snapshot;refresh:number;retry:number;fails:number}>();
const slugFilter: Record<string,string> = {memecoins:'meme-token',protocols:'layer-1'};
type Json = Record<string,unknown>;
function object(value:unknown): Json {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Json : {};
}
function number(value:unknown): number | undefined {
  return typeof value==='number' && Number.isFinite(value) && Math.abs(value)<=1e30 ? value : undefined;
}
function label(value:unknown, limit:number): string | undefined {
  return typeof value==='string' && value.trim() && value.length<=limit && !/[<>\u0000-\u001f]/.test(value) ? value.trim() : undefined;
}
export class DataError extends Error {
  code:string;
  retryMs:number;
  constructor(code:string, message:string, retryMs=60_000) {super(message);this.code=code;this.retryMs=retryMs;}
}
export function digest(buffer:ArrayBuffer):string {
  return [...new Uint8Array(buffer)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export function coinRows(body:unknown, now:number, nft=false):Observation[] {
  if(!Array.isArray(body)) throw new DataError('DATA_SCHEMA','The provider returned an unsupported response.');
  const assets:Observation[]=[], seen=new Set<string>();
  for(const raw of body) {
    const row=object(raw), id=label(row.id,140), name=label(row.name,100), symbol=label(row.symbol,45);
    if(!id || !name || (nft?false:!symbol) || seen.has(id)) continue;
    const time=nft ? now : Date.parse(String(row.last_updated));
    if(!Number.isFinite(time) || time<=now-MAX_AGE || time>now+300000) continue;
    const entries: Record<string,unknown> = nft ? {
      cap:object(row.market_cap).usd,price:object(row.floor_price).usd,volume:object(row.volume_24h).usd,
      supply:row.total_supply, holders:row.number_of_unique_addresses,change:object(row.floor_price_24h_percentage_change).usd,sales:row.one_day_sales,
    } : {
      cap:row.market_cap,price:row.current_price,volume:row.total_volume,supply:row.circulating_supply,
      total_supply:row.total_supply, rank:row.market_cap_rank,change:row.price_change_percentage_24h,
      week:row.price_change_percentage_7d_in_currency, ath_distance:row.ath_change_percentage,
    };
    const fields:Record<string,FieldValue>={};
    for(const [field,v] of Object.entries(entries)) {
      const n=number(v);
      if(n!==undefined && (['change','week','ath_distance'].includes(field) || n>=0)) fields[field]=n;
    }
    if((Number(fields.cap)||0)<=0 || (Number(fields.price)||0)<=0 || typeof fields.supply!=='number' || typeof fields.volume!=='number') continue;
    if(!nft && typeof row.ath_date==='string' && Number.isFinite(Date.parse(row.ath_date)) && Date.parse(row.ath_date)<=now) fields.ath_year=new Date(row.ath_date).getUTCFullYear();
    if(nft && label(row.asset_platform_id,100)) fields.network=String(row.asset_platform_id);
    if(!nft && typeof fields.total_supply==='number' && fields.total_supply>0 && fields.supply<=fields.total_supply) fields.circulation=100*fields.supply/fields.total_supply;
    const asset:Observation={id,name,symbol:(symbol || name.split(/\s+/).map(w=>w[0]).join('').slice(0,6)).toUpperCase(), fields,
      observedAt:new Date(time).toISOString(),sourceUrl:'https://www.coingecko.com/en/'+(nft?'nft/':'coins/')+encodeURIComponent(id)};
    const image=providerImage(typeof row.image==='string'?row.image:object(row.image).small_2x??object(row.image).small);
    if(image)asset.image=image;
    if(nft){
      mergeProfile(asset,identityProfile(row,true,new Date(now).toISOString()));
      const held=fields.holders, minted=fields.supply;
      if(typeof held==='number'&&typeof minted==='number'&&held>0&&minted>=held)fields.ownership_ratio=held/minted;
    }
    const contract=label(row.contract_address,132);
    if(nft && contract) asset.contract=contract;
    seen.add(id);assets.push(asset);
    if(assets.length>=LIMIT) break;
  }
  return assets;
}
function requester(key:string|undefined, endpoints:Set<string>) {
  const base=key?'https://pro-api.coingecko.com/api/v3':'https://api.coingecko.com/api/v3';
  let calls=0;
  return async function get(path:string):Promise<unknown> {
    if(!path.startsWith('/') || path.startsWith('//')) throw new DataError('DATA_PATH','Invalid provider endpoint.');
    const url=new URL(base+path);
    for(let attempt=0;attempt<2;attempt++) {
      if(++calls>11) throw new DataError('DATA_BUDGET','The snapshot request budget is exhausted.');
      let response:Response | undefined;
      try {response=await fetch(url,{headers:key?{'x-cg-pro-api-key':key,Accept:'application/json'}:{Accept:'application/json'},signal:AbortSignal.timeout(6500),redirect:'manual'});} catch { /* Only transient connection failures retry. */ }
      if(response?.ok) {
        try { const data:unknown=await response.json(); endpoints.add(url.pathname.replace('/api/v3','')+url.search); return data; }
        catch {throw new DataError('DATA_SCHEMA','The provider returned invalid JSON.');}
      }
      if(response?.status===401 || response?.status===403) throw new DataError('DATA_ACCESS','This catalog is unavailable under the configured API access.');
      if(response?.status===429) {
        const hint=Number(response.headers.get('Retry-After'));
        throw new DataError('DATA_LIMIT','The data provider is temporarily rate limited.',Number.isFinite(hint)?Math.max(60000,Math.min(3600000,hint*1000)):60000);
      }
      if(response && response.status<500) throw new DataError('DATA_SCHEMA','The configured data endpoint is unavailable.');
      if(!attempt) await new Promise(res=>setTimeout(res,180+crypto.getRandomValues(new Uint8Array(1))[0]));
    }
    throw new DataError('DATA_OFFLINE','The data provider could not be reached.');
  };
}
function observationNote(a:Observation,key:string,value:string,note:string) {
  a.fields[key]=value;
  (a.fieldNotes??={})[key]=note;
}
async function fetchCatalog(category:CategoryId, key:string|undefined, now:number,db?:DataEnvironment['DB']):Promise<Snapshot> {
  const endpoints=new Set<string>(), get=requester(key,endpoints), nft=category==='nfts';
  const filter=slugFilter[category] ? '&category='+slugFilter[category] : '';
  const path=category==='events'?'/coins/markets?vs_currency=usd&ids='+eventCoins.join(','):nft?'/nfts/markets?order=market_cap_usd_desc&per_page=64&page=1':'/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=80&page=1&sparkline=false&price_change_percentage=7d'+filter;
  const recorded=coinRows(await get(path),now,nft);
  const assets=category==='events'?eventAssets(recorded):recorded;
  if(!nft&&category!=='events')for(const asset of assets)enrichProjectHistory(asset);
  if(assets.length<20) throw new DataError('DATA_QUALITY','Fewer than twenty recent, complete identities met the verification threshold.');
  if(!nft&&db&&category!=='events'){
    const saved=await db.prepare('SELECT profiles FROM data_identity_catalog WHERE category=?').bind(category).first<{profiles:string}>();
    if(saved){const profiles:Record<string,IdentityProfile>=JSON.parse(saved.profiles);for(const a of assets)if(profiles[a.id])mergeProfile(a,profiles[a.id]);}
  }
  if(category==='events'&&db){
    const row=await db.prepare("SELECT profiles FROM data_identity_catalog WHERE category='events'").bind().first<{profiles:string}>();
    if(row){const archive:Record<string,{text:string;path:string;observedAt:string}>=JSON.parse(row.profiles);
      for(const event of assets){const datum=archive[event.id];if(datum)event.fieldNotes={...event.fieldNotes,history:datum.text+' Retrieved '+datum.observedAt.slice(0,10)+' from '+datum.path};}}
  }
  // Optional comparative context only on the Analyst tier. A provider outage must not mix
  // snapshots, attempt another plan, or interpret a missing response as a negative fact.
  const optional=async (path:string) => {try{return await get(path);}catch(e){if(e instanceof DataError && (e.code==='DATA_SCHEMA' || e.code==='DATA_OFFLINE'))return undefined;throw e;}};
  if(key && category==='cryptocurrencies') {
    const [trending,chart,pools]=await Promise.all([optional('/search/trending'),optional('/coins/solana/market_chart?vs_currency=usd&days=7'),optional('/onchain/networks/solana/pools?include=base_token,quote_token')]);
    const coins=object(trending).coins;
    if(Array.isArray(coins) && coins.length>0 && coins.every(x=>typeof object(object(x).item).id==='string')) {
      const ids=new Set(coins.map(x=>object(object(x).item).id));
      for(const a of assets) observationNote(a,'trending',ids.has(a.id)?'on':'off','Membership in the complete /search/trending.coins[].item.id response at retrieval.');
    }
    const prices=object(chart).prices;
    if(Array.isArray(prices)) {
      const points=prices.filter((v):v is [number,number]=>Array.isArray(v) && typeof v[0]==='number' && typeof v[1]==='number' && v[1]>0).sort((x,y)=>x[0]-y[0]);
      const start=points[0],end=points.at(-1);
      if(start && end && end[0]-start[0]>6*24*HOUR && Math.abs(now-end[0])<MAX_AGE) {
        const benchmark=100*(end[1]/start[1]-1);
        const note='SOL prices from /coins/solana/market_chart?vs_currency=usd&days=7: '+JSON.stringify([start,end])+'. Compared 100*(last/first−1) with price_change_percentage_7d_in_currency.';
        for(const a of assets) if(typeof a.fields.week==='number') observationNote(a,'sol_week',a.fields.week>=benchmark?'at or above':'below',note);
      }
    }
    const resources=object(pools),tokens=resources.included;
    if(Array.isArray(tokens) && Array.isArray(resources.data) && resources.data.length>0) {
      const included=new Map(tokens.map(t=>[object(t).id,object(object(t).attributes)]));
      const ids=new Map<string,string>();
      for(const item of resources.data) for(const side of ['base_token','quote_token']) {
        const token=included.get(object(object(object(object(item).relationships)[side]).data).id);
        if(typeof token?.coingecko_coin_id==='string' && typeof token?.address==='string') ids.set(token.coingecko_coin_id,token.address);
      }
      if(ids.size) for(const a of assets) if(ids.has(a.id)) {
        a.contract=ids.get(a.id);
        observationNote(a,'sol_pool','yes','Solana pool relationship -> included token.coingecko_coin_id and attributes.address, exact canonical ID match. '+a.contract);
      }
    }
  }
  if(key && nft) {
    const reference=assets[0], path='/nfts/'+encodeURIComponent(reference.id)+'/market_chart?days=7';
    const chart=object(await optional(path)),points=chart.floor_price_usd;
    if(Array.isArray(points)) {
      const ticks=points.filter((p):p is [number,number]=>Array.isArray(p) && Number.isFinite(p[0]) && typeof p[1]==='number' && p[1]>0 && p[0]>=now-8*24*HOUR && p[0]<=now+300000);
      if(ticks.length>1) {
        const sorted=ticks.map(p=>p[1]).sort((a,b)=>a-b);
        const mid=Math.floor(sorted.length/2), median=sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
        const note=path+' floor_price_usd: median '+median+' USD across '+ticks.length+' valid points. Benchmark collection '+reference.id+'.';
        for(const a of assets) observationNote(a,'nft_week',Number(a.fields.price)>=median?'at or above':'below',note);
      }
    }
  }
  const asOf=new Date(now).toISOString(), source=key?'CoinGecko Pro API':'CoinGecko Public API';
  const hash=digest(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([category,asOf,assets]))));
  return {id:hash,category,asOf,source,assets,endpoints:[...endpoints].sort(),expiresAt:Math.min(now+MAX_AGE,...assets.map(a=>Date.parse(a.observedAt)+MAX_AGE))};
}
export async function cryptoSnapshot(category:CategoryId,env:DataEnvironment,now:number):Promise<Snapshot> {
  const key=env.COINGECKO_PRO_API_KEY,mode=key?'pro':'public';
  if(!key && (env.COINGECKO_MODE!=='public' || category==='nfts')) throw new DataError('DATA_ACCESS','The authorized data source is unavailable.');
  const slot='v5/'+mode+'/'+category;
  if(!memory.has(slot)) memory.set(slot,{refresh:0,retry:0,fails:0});
  const state=memory.get(slot)!;
  if(state.snap && state.refresh>now && state.snap.expiresAt>now)return state.snap;
  const fallback=()=>state.snap && state.snap.expiresAt>now?state.snap:undefined;
  const inFlight=pending.get(slot); if(inFlight)return inFlight;
  const work=(async()=>{
    const db=env.DB,owner=crypto.randomUUID();
    if(db) {
      const row=await db.prepare('SELECT snapshot,refresh_at,expires_at FROM data_catalog_cache WHERE slot=? AND expires_at>?').bind(slot,now).first<{snapshot:string;refresh_at:number;expires_at:number}>();
      if(row) {
        const snap=JSON.parse(row.snapshot) as Snapshot;
        if(snap.category===category && Array.isArray(snap.assets) && snap.expiresAt>now) {
          state.snap=snap;state.refresh=row.refresh_at;
          if(state.refresh>now)return snap;
        }
      }
    }
    if(state.retry>now){const old=fallback();if(old)return old;throw new DataError('DATA_PAUSED','The provider is cooling down. Please try again shortly.');}
    if(db) {
      const result=await db.prepare('INSERT INTO data_catalog_gate(slot,lease_until,owner) VALUES(?,?,?) ON CONFLICT(slot) DO UPDATE SET lease_until=excluded.lease_until,owner=excluded.owner WHERE data_catalog_gate.lease_until<=?').bind(slot,now+90000,owner,now).run();
      if(!result.meta?.changes){const old=fallback();if(old)return old;throw new DataError('DATA_PAUSED','The catalog is being refreshed. Please try again shortly.');}
    }
    try {
      const snap=await fetchCatalog(category,key,now,db);
      const refresh=Math.min(now+FRESH,snap.expiresAt);
      if(db) {
        await db.prepare('INSERT INTO data_catalog_cache(slot,snapshot,refresh_at,expires_at) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM data_catalog_gate WHERE slot=? AND owner=?) ON CONFLICT(slot) DO UPDATE SET snapshot=excluded.snapshot,refresh_at=excluded.refresh_at,expires_at=excluded.expires_at').bind(slot,JSON.stringify(snap),refresh,snap.expiresAt,slot,owner).run();
        await db.prepare('UPDATE data_catalog_gate SET lease_until=0,failures=0,calls=calls+1 WHERE slot=? AND owner=?').bind(slot,owner).run();
      }
      state.snap=snap;state.refresh=refresh;state.retry=0;state.fails=0;
      return snap;
    } catch(error) {
      state.fails++;
      const hard=error instanceof DataError && error.code==='DATA_ACCESS';
      const delay=Math.max(error instanceof DataError ? error.retryMs : 60000,Math.min(30*60000,60000*Math.pow(2,Math.min(state.fails-1,5))));
      state.retry=now+delay;
      if(db) await db.prepare('UPDATE data_catalog_gate SET lease_until=?,failures=failures+1 WHERE slot=? AND owner=?').bind(state.retry,slot,owner).run();
      if(hard){state.snap=undefined;if(db)await db.prepare('DELETE FROM data_catalog_cache WHERE slot=?').bind(slot).run();}
      const old=fallback(); if(old && !hard)return old;
      throw error;
    }
  })();
  pending.set(slot,work);
  try{return await work;}finally{pending.delete(slot);}
}
