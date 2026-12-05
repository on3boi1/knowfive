import type {Actor,Store} from './store.ts';
import {requireGame} from './rules.ts';
import {achievementCatalog,earnedAchievements,badgeSvg,badgeMetadata} from '../identity/achievements.ts';
import {readOperation,operationView,advanceOperation} from '../identity/operations.ts';
import type {ChainEnv} from '../identity/chain.ts';
type Env=ChainEnv&{DB:D1Database};
function earned(s:Store,a:Actor){
 const stats=s.profile(a,true).stats;const results=s.rows<{code:string;rank:number;category:string;body:string}>("SELECT r.code,r.rank,r.category,json_object('cards',json_extract(m.body,'$.cards'),'guesses',json_extract(m.body,'$.guesses')) body FROM results r JOIN rooms m ON m.code=r.code WHERE r.uid=? AND r.ranked=1 ORDER BY r.at,r.rowid",a.id);
 let perfectMatches=0,unreadableWins=0,cryptoWins=0,nftWins=0,cultureWins=0;
 for(const row of results){const m=JSON.parse(row.body) as import('./match.ts').Match,g=m.guesses[a.id];if(g&&g.guesses.every(p=>p.confidence===100&&p.candidate===m.cards[p.target]))perfectMatches++;
 if(row.rank===1){if(Object.values(m.guesses).every(g=>g.guesses.every(p=>p.target!==a.id||p.candidate!==m.cards[a.id])))unreadableWins++;
 if(['music','movies','general','sports'].includes(row.category))cultureWins++;if(row.category==='nfts')nftWins++;if(row.category==='cryptocurrencies')cryptoWins++;}}
 const weeklyWins=s.rows<{result:string}>('SELECT w.result FROM weeks w JOIN entries e ON e.cycle=w.id WHERE e.uid=? AND w.demo=0 AND w.result IS NOT NULL',a.id).filter(w=>JSON.parse(w.result).winners[0]?.id===a.id).length;
 return earnedAchievements({...stats,perfectMatches,unreadableWins,cryptoWins,nftWins,cultureWins,weeklyWins,firstMatchWon:results[0]?.rank===1});
}
export async function identity(path:string,post:boolean,b:Record<string,unknown>,a:Actor|undefined,s:Store,env:Env){
 const metadata=/^\/api\/identity\/metadata\/([a-z-]+)\.(svg|json)$/.exec(path);
 if(metadata&&!post){const badge=achievementCatalog.find(x=>x.id===metadata[1]);requireGame(badge,'Badge unavailable.',404);return metadata[2]==='svg'?new Response(badgeSvg(badge),{headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}}):Response.json(badgeMetadata(badge,env.PUBLIC_ORIGIN!))}
 requireGame(a,'Enter the game first.',401);const response=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'no-store'}});
 if(path==='/api/identity/receipt'&&post){
 const m=s.room(String(b.code));requireGame(m.seats.some(p=>p.id===a.id)&&m.result,'Completed member match required.',403);
 if(m.realm==='guest'||env.SOLANA_ENABLE_DEVNET_RECEIPTS!=='true'||!env.SOLANA_DEVNET_SIGNER)return response({status:'Offchain commitment available. This match has no sponsored Devnet receipt.'});
 const input={kind:'receipt' as const,key:'receipt:'+m.code,owner:'arena',target:m.result.digest};
 const row=await advanceOperation(env.DB,input,async()=> (await import('../identity/chain.ts')).openDevnet(env));return response(operationView(row));}
 requireGame(!a.guest,'Sign in to access achievements.',403);
 const eligibility=earned(s,a);
 if(path==='/api/identity/badges'&&!post)return response(achievementCatalog.map(b=>({id:b.id,name:b.name,earned:eligibility.has(b.id)})));
 requireGame(post&&path==='/api/identity/claim','Unknown identity route.',404);const badge=achievementCatalog.find(x=>x.id===b.badge);
 requireGame(badge&&eligibility.has(badge.id),'Achievement has not been earned.',403);
 const key='claim:'+a.id+':'+badge.id;
 const existing=await readOperation(env.DB,key);if(existing?.state==='confirmed')return response(operationView(existing));
 if(!env.SOLANA_DEVNET_SIGNER||env.SOLANA_ENABLE_DEVNET_CLAIMS!=='true')return response({status:'Earned. Sponsored Devnet minting is unavailable.'});
 const wallet=await env.DB.prepare('SELECT address FROM identity_wallets WHERE player_id=? AND expires_at>?').bind(a.id,Math.floor(Date.now()/1000)).first<{address:string}>();
 requireGame(wallet?.address,'Sign in with a verified Solana wallet to claim.',409);
 const row=await advanceOperation(env.DB,{key,kind:'claim',owner:a.id,target:badge.id,wallet:wallet.address,badge},async()=>(await import('../identity/chain.ts')).openDevnet(env));return response(operationView(row));}

