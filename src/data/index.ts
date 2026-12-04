import culture from './culture.json' with {type:'json'};
import {catalog,categoryAvailability} from './catalog.ts';
import {cryptoSnapshot,DataError,digest} from './provider.ts';
import type {CategoryId,DataEnvironment,Observation,Snapshot} from './types.ts';
export {catalog,categoryAvailability,DataError};
export {buildDeck,compareCards} from './deck.ts';
export type {CategoryId,Card,Clue,Deck,Snapshot,Observation,DataEnvironment} from './types.ts';
const cultureCache=new Map<string,Promise<Snapshot>>();
export async function loadSnapshot(category:string,env:DataEnvironment={},now=Date.now()):Promise<Snapshot>{
  const entry=categoryAvailability(env).find(c=>c.id===category);
  if(!entry || (entry.division==='Crypto'&&!entry.supported))throw new DataError('DATA_UNAVAILABLE',entry?.reason??'Unknown category.');
  if(entry.division==='Crypto')return cryptoSnapshot(entry.id,env,now);
  let frozen=cultureCache.get(category);
  if(!frozen){
    const assets=culture.categories[category as keyof typeof culture.categories] as Observation[];
    frozen=(async()=>{
      const id=digest(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(assets))));
      return {id,category:category as CategoryId,source:'Wikidata · CC0',asOf:culture.retrievedAt,assets,endpoints:['https://www.wikidata.org/w/api.php'],expiresAt:Number.MAX_SAFE_INTEGER};
    })();
    cultureCache.set(category,frozen);
  }
  return frozen;
}
