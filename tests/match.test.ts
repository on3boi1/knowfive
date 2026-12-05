import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Store} from '../src/backend/store.ts';
import {seat,addSeat,lobby,act,advance,view} from '../src/backend/match.ts';
import {loadSnapshot,buildDeck} from '../src/data/index.ts';
export function memoryStore(){
 const db=new DatabaseSync(':memory:');
 return new Store({exec(sql,...args){if(!args.length&&sql.trim().split(';').filter(Boolean).length>1){db.exec(sql);return {toArray:()=>[]}}const statement=db.prepare(sql);const rows=statement.all(...args);return {toArray:()=>rows};}} as any);
}
for(const capacity of [2,3] as const)test('independent guests complete '+capacity+'-seat match with trade, marketplace and settlement',async()=>{
 const s=memoryStore(),m=lobby('A123456789','private','general',capacity,'guest',1000);
 const ids=Array.from({length:capacity},(_,i)=>{const a=s.actor('Scout '+i);addSeat(m,seat(a.id,a.name,true));return a.id});
 const [a,b]=ids, deck=buildDeck(await loadSnapshot('general'),capacity);
 const cmd=(id,type,rest={})=>act(m,id,{type,...rest},2000,s,deck);
 for(const id of ids)cmd(id,'ready');
 assert.equal(view(m,a,2000,s.balance(a)).own,null);
 for(const id of ids)cmd(id,'open');
 cmd(a,'opening',{index:0});
 assert.deepEqual(view(m,b,2000,0).intel[a],[]);
 for(const id of ids.slice(1))cmd(id,'opening',{index:0});
 cmd(a,'offer',{target:b,index:1});cmd(b,'accept',{offer:m.offers[0].id,index:1});cmd(a,'confirm',{offer:m.offers[0].id});
 cmd(b,'list',{subject:b,index:2,price:30});cmd(a,'buy',{listing:m.listings[0].id});
 assert.equal(s.balance(a),9870);assert.equal(s.balance(b),9930);assert.throws(()=>cmd(a,'buy',{listing:m.listings[0].id}));
 const leads=()=>view(m,a,2000,0).leads![b];
 if(leads().investigate){cmd(a,'investigate',{target:b});assert.throws(()=>cmd(a,'investigate',{target:b}));}
 else{assert.throws(()=>cmd(a,'investigate',{target:b}));assert.ok(!m.investigated.includes(a))}
 if(leads().compare){cmd(a,'compare',{target:b});assert.throws(()=>cmd(a,'compare',{target:b}));}
 else{assert.throws(()=>cmd(a,'compare',{target:b}));assert.equal(m.comparisons[a][b],undefined)}
 assert.throws(()=>view(m,'spectator',2000,0));
 assert.throws(()=>cmd(a,'predict',{guesses:[]}));

 cmd(a,'chat',{text:'Which clue matters most?'});cmd(b,'mute',{target:a});assert.equal(view(m,b,2000,0).chat.length,0);
 advance(m,m.deadline,s);assert.equal(m.phase,'PREDICTION');
 for(const id of ids)cmd(id,'predict',{guesses:ids.filter(x=>x!==id).map(target=>({target,candidate:m.cards[target],confidence:id===a?100:50}))});
 assert.equal(m.phase,'COMPLETE');assert.equal(m.result.rankings[0].id,a);assert.equal(s.balance('match:'+m.code),0);assert.equal(s.balance('fees:guest'),capacity*5);
 assert.equal(s.leaders().length,0);assert.equal(s.profile(s.one('SELECT * FROM actors WHERE id=?',a),true).stats.matches,1);
});

test('a practice opponent opens with a clue that preserves plausible alternatives',async()=>{
 const store=memoryStore(),m=lobby('B123456789','practice','general',2,'guest',1000);
 const a=store.actor('Player'),b=store.actor('Practice');
 addSeat(m,seat(a.id,a.name,true));addSeat(m,seat(b.id,b.name,true,true));
 const deck=buildDeck(await loadSnapshot('general'),2);
 act(m,a.id,{type:'ready'},1000,store,deck);act(m,a.id,{type:'open'},1001,store);
 const hand=deck.pool.find(c=>c.id===m.cards[b.id])!.clues;
 assert.equal(hand[m.choices[b.id]].evidence.matched,Math.max(...hand.map(c=>c.evidence.matched)));
});

test('late and repeated commands preserve private hands, incomplete ranking and integer balances',async()=>{
 const store=memoryStore(),m=lobby('C123456789','private','general',2,'guest',0);
 const [a,b]=['One','Two'].map(n=>store.actor(n));for(const x of [a,b])addSeat(m,seat(x.id,x.name,true));
 const deck=buildDeck(await loadSnapshot('general'),2);
 const command=(id:string,type:string,data={})=>act(m,id,{type,...data},1000,store,deck);
 command(a.id,'ready');command(b.id,'ready');
 for(const x of [a,b])command(x.id,'open');
 command(a.id,'opening',{index:0});command(b.id,'opening',{index:0});
 command(a.id,'offer',{target:b.id,index:1});
 const offer=m.offers[0].id;
 assert.equal(view(m,b.id,1000,0).offers[0].index,undefined);
 command(b.id,'accept',{offer,index:1});assert.equal(view(m,b.id,1000,0).intel[a.id].length,1);
 command(a.id,'confirm',{offer});assert.throws(()=>command(a.id,'confirm',{offer}));
 assert.equal(m.trades[a.id],1);assert.equal(m.trades[b.id],1);
 const before=store.balance(a.id);
 assert.throws(()=>command(a.id,'list',{subject:b.id,index:4,price:20}));assert.equal(store.balance(a.id),before);
 advance(m,m.deadline,store);
 const guess={target:b.id,candidate:m.cards[a.id],confidence:25};
 assert.throws(()=>command(a.id,'predict',{guesses:[{...guess,confidence:99}]}));
 command(a.id,'predict',{guesses:[guess],score:900,at:1});assert.throws(()=>command(a.id,'predict',{guesses:[guess]}));
 advance(m,m.deadline,store);assert.equal(m.result!.rankings[0].id,a.id);assert.equal(m.result!.rankings[0].score,-12.5);
 assert.equal(m.result!.rankings[1].complete,false);assert.equal(store.balance('match:'+m.code),0);
 const settled=store.balance(a.id);advance(m,999999999,store);assert.equal(store.balance(a.id),settled);assert.deepEqual(store.leaders(),[]);
});
