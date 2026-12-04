import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildDeck} from '../src/data/deck.ts';
import {eventAssets} from '../src/data/events.ts';
import {enrichProjectHistory} from '../src/data/project-history.ts';
import {coinRows} from '../src/data/provider.ts';

const cache='.local/identities/';
const read=async name=>JSON.parse(await readFile(cache+name+'.json','utf8'));
const market=await read('cryptocurrencies');
let checked=0,subsets=0;
for(const category of ['cryptocurrencies','memecoins','protocols','nfts','events']){
 const snapshot=category==='events'?{...market,category,assets:eventAssets(market.assets)}:await read(category);
 if(category==='nfts')snapshot.assets=coinRows(await read('nft-descriptions'),Date.now(),true);
 else if(category!=='events')snapshot.assets.forEach(enrichProjectHistory);
 let clues=0,lexical=0;
 for(const capacity of [2,3]){
  for(let i=0;i<50;i++){
   const deck=buildDeck(snapshot,capacity);
   assert.equal(deck.pool.length,capacity===2?10:20);
   for(const id of deck.assigned){
    const card=deck.pool.find(c=>c.id===id);
    assert.equal(card.clues.length,5);
    const fits=set=>deck.pool.filter(p=>set.every(c=>c.evidence.matches.includes(p.id)));
    assert.ok([3,4].includes(fits(card.clues.slice(0,2)).length));
    assert.deepEqual(fits(card.clues).map(c=>c.id),[id]);
    for(let mask=0;mask<32;mask++){assert.ok(fits(card.clues.filter((_,j)=>mask&(1<<j))).some(c=>c.id===id));subsets++}
    const numberFields=card.clues.map(c=>c.field).filter(f=>['rank','supply','genesis','event_year','symbol_length'].includes(f));
    assert.equal(new Set(numberFields).size,numberFields.length);
    for(const clue of card.clues){assert.ok(clue.evidence.sourceUrl.startsWith('https://'));clues++;if(['word_count','symbol_length','name_first','name_last','symbol_first'].includes(clue.field))lexical++}
   }
   checked++;
  }
 }
 console.log(category,snapshot.assets.length,'verified identities;',clues-lexical,'of',clues,'non-spelling clues');
}
console.log(checked,'packs;',subsets,'clue subsets checked');

