import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Store} from '../src/backend/store.ts';
import {startOfWeek,weeklyRoute,initWeekly} from '../src/backend/weekly.ts';
import {RULES} from '../src/backend/rules.ts';

test('FIVE DROP releases at UTC noon, settles a five-way tie once, and preserves escrow',async()=>{
 const db=new DatabaseSync(':memory:');
 const store=new Store({exec(sql:string,...args:any[]){if(!args.length){db.exec(sql);return {toArray:()=>[]}}const rows=db.prepare(sql).all(...args);return {toArray:()=>rows}}} as any);
 initWeekly(store);
 const monday=Date.parse('2026-12-07T12:00:00Z'),day=86400000;
 assert.equal(startOfWeek(monday-1),monday-7*day);assert.equal(startOfWeek(monday),monday);
 const id='week-'+monday+'-events', card={id:'a',name:'A',symbol:'A',clues:Array.from({length:5},(_,i)=>({text:'Fixture '+i,weight:i+1}))};
 const deck={assigned:['a'],pool:[card,{...card,id:'b'}],question:{prompt:'Fixture',options:['1','2'],answer:'1'}};
 store.sql.exec('INSERT INTO weeks VALUES(?,?,?,?,?,?,NULL)',id,'events',monday,day,0,JSON.stringify(deck));
 const actors=Array.from({length:6},(_,i)=>store.actor('Test '+i,'fixture-'+i));
 const route=(now:number,entry=false,i=0)=>weeklyRoute(entry?'/api/weekly/entry':'/api/weekly',new URL('https://knowfive.pages.dev/api/weekly?category=events'),entry,{id,candidate:'a',bonus:'1'},actors[i],store,{COINGECKO_MODE:'public'},fn=>fn(),now);
 for(let i=0;i<5;i++){const x:any=await route(monday+i*day);assert.equal(x.cycles[0].clues.length,i+1);assert.equal(x.cycles[0].result,null);if(i<4)assert.deepEqual(x.cycles[0].bonusOptions,[])}
 await assert.rejects(route(monday+4*day-1,true));
 for(let i=0;i<6;i++)await route(monday+4*day,true,i);
 await assert.rejects(route(monday+4*day,true));
 await assert.rejects(route(monday+5*day,true));
 const end:any=await route(monday+5*day);assert.deepEqual(end.cycles[0].result.winners.map((w:any)=>w.id),actors.slice(0,5).map(a=>a.id));
 assert.deepEqual(end.cycles[0].result.winners.map((w:any)=>w.payout),[1140,713,427,342,228]);
 const funds=actors.map(a=>store.balance(a.id));await route(monday+5*day+10);
 assert.deepEqual(actors.map(a=>store.balance(a.id)),funds);assert.equal(store.balance('weekly:'+id),0);assert.equal(store.balance('fees:registered'),150);
 assert.equal(RULES.weeklyEntry,500);db.close();
});
