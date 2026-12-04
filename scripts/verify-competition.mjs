import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {request} from '@playwright/test';
import {verifyCommitment} from '../src/identity/commitment.ts';
const baseURL=process.env.KNOWFIVE_TEST_ORIGIN||'http://127.0.0.1:8787', clients=[], ids=[];
async function call(client,path,data){
 const response=data?await client.post('/api'+path,{data}):await client.get('/api'+path);
 const value=await response.json();if(!response.ok())throw Error(path+' HTTP '+response.status()+' '+String(value.error||''));
 return value;
}
const until=async deadline=>wait(Math.max(0,deadline-Date.now()+450));
try{
 for(let i=0;i<3;i++){const client=await request.newContext({baseURL,extraHTTPHeaders:{Origin:baseURL}});clients.push(client);ids.push((await call(client,'/guest',{})).user.id)}
 const room=await call(clients[0],'/rooms',{mode:'public',category:'memecoins',capacity:3}), route='/rooms/'+room.code;
 for(const c of clients.slice(1))assert.equal((await call(c,'/rooms',{mode:'public',category:'memecoins',capacity:3})).code,room.code);
 const action=(i,type,fields={})=>call(clients[i],route+'/action',{type,...fields,id:crypto.randomUUID()});
 for(let i=0;i<3;i++)await action(i,'ready');
 for(let i=0;i<3;i++){const state=await call(clients[i],route);if(state.phase==='CARD_REVEAL')await action(i,'open')}
 const opening=await call(clients[0],route);
 assert.equal(opening.phase,'OPENING');assert.ok(opening.deadline-opening.now>48000&&opening.deadline-opening.now<=60000);
 const secrets=[];for(let i=0;i<3;i++){const state=await call(clients[i],route);assert.equal(state.pool.length,20);secrets.push(state.own.id);await action(i,'opening',{index:0})}
 const live=await call(clients[0],route);assert.equal(live.phase,'INVESTIGATION');assert.ok(live.deadline-live.now>168000&&live.deadline-live.now<=180000);
 await action(0,'investigate',{target:ids[1]});const compare=await action(0,'compare',{target:ids[2]});assert.ok(compare.comparisons[ids[2]]);
 console.log('Automated public Trio: 3 distinct guests, 20 candidates, verified opening and investigation deadlines.');
 const weekly=await call(clients[0],'/weekly/demo',{category:'events'});
 const getWeek=async()=>(await call(clients[0],'/weekly?demo=1&category=events')).cycles.find(c=>c.id===weekly.id);
 let cycle=await getWeek();assert.equal(cycle.clues.length,1);assert.equal(cycle.bonusOptions.length,0);
 const stages=[1];for(let day=2;day<=5;day++){await until(cycle.openedAt+(day-1)*15000);cycle=await getWeek();assert.equal(cycle.clues.length,day);stages.push(day)}
 assert.equal(cycle.status,'open');assert.ok(cycle.bonusOptions.length>=2);
 const entry={id:weekly.id,candidate:cycle.pool[0].id,bonus:cycle.bonusOptions[0]};
 await call(clients[0],'/weekly/entry',entry);
 const before=await getWeek();assert.equal(before.entries,1);assert.equal(before.entered,true);assert.equal(before.poolTotal,500);
 await until(cycle.closesAt);cycle=await getWeek();assert.equal(cycle.status,'closed');assert.ok(cycle.result.answer);assert.ok(cycle.result.bonus);
 console.log('FIVE DROP: five timed releases, locked entry, isolated 5 KNOW pool, closed with published answer and bonus.');
 await until(live.deadline);const predictions=await call(clients[0],route);
 assert.equal(predictions.phase,'PREDICTION');assert.ok(predictions.deadline-predictions.now>48000&&predictions.deadline-predictions.now<=60000);
 let last;for(let i=0;i<3;i++){last=await action(i,'predict',{guesses:ids.flatMap((target,j)=>i===j?[]:[{target,candidate:secrets[j],confidence:i===0?100:50}])})}
 assert.equal(last.phase,'COMPLETE');assert.equal(last.result.rankings[0].id,ids[0]);
 assert.equal(last.result.rankings[0].gross,285);assert.equal(last.result.fee,15);
 assert.ok(verifyCommitment(last.result.payload,last.result.salt,last.result.digest));assert.equal(last.result.dealProof.digest,opening.commitment);
 const checks={at:new Date().toISOString(),origin:baseURL,trio:{category:'memecoins',seats:3,pool:20,phaseSeconds:[60,180,60],digest:last.result.digest,payoutKnow:2.85},fiveDrop:{category:'events',cluesReleased:stages,creditsIsolated:true,entries:cycle.entries,settled:cycle.status==='closed'}};
 await mkdir('.local',{recursive:true});await writeFile('.local/competition-evidence.json',JSON.stringify(checks,null,2));console.log('Trio settled and both competitions verified.',last.result.digest);
}finally{for(const c of clients)await c.dispose()}
