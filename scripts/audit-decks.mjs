import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildDeck} from '../src/data/deck.ts';
import {eventAssets} from '../src/data/events.ts';
import {enrichProjectHistory} from '../src/data/project-history.ts';
import {coinRows} from '../src/data/provider.ts';

import {comparisonOptions,investigationOptions,plausible,selectComparison} from '../src/data/intelligence.ts';
const cache='.local/identities/';
const read=async name=>JSON.parse(await readFile(cache+name+'.json','utf8'));
const market=await read('cryptocurrencies');
let checked=0,subsets=0,relations=0,investigations=0;
for(const category of ['cryptocurrencies','memecoins','protocols','nfts','events']){
 const snapshot=category==='events'?{...market,category,assets:eventAssets(market.assets)}:await read(category);
 if(category==='nfts')snapshot.assets=coinRows(await read('nft-descriptions'),Date.now(),true);
 else if(category!=='events')snapshot.assets.forEach(enrichProjectHistory);
 const dimensions=new Set(); let clues=0,lexical=0;
 for(const capacity of [2,3]){
  for(let i=0;i<100;i++){
   const deck=buildDeck(snapshot,capacity);
   assert.equal(deck.pool.length,capacity===2?10:20);
   for(const id of deck.assigned){
    const card=deck.pool.find(c=>c.id===id);
    assert.equal(card.clues.length,5);
    const fits=set=>deck.pool.filter(p=>set.every(c=>c.evidence.matches.includes(p.id)));
    assert.ok([3,4].includes(fits(card.clues.slice(0,2)).length));
    assert.deepEqual(fits(card.clues).map(c=>c.id),[id]);
    for(let mask=0;mask<32;mask++){
      const known=card.clues.map((_,i)=>i).filter(i=>mask&(1<<i)),facts=known.map(i=>card.clues[i]);
      assert.ok(fits(facts).some(c=>c.id===id));subsets++;
      for(const own of deck.pool.filter(c=>c.id!==id&&deck.assigned.includes(c.id))){
        const pool=plausible(deck.pool,own.id,facts);
        const options=comparisonOptions(own,card,deck.pool,pool);
        for(const o of options){assert.ok(o.matches.includes(id)&&o.after>0&&o.after<pool.length);dimensions.add(o.family);relations++}
        const chosen=selectComparison(options,[]);if(chosen&&options.filter(o=>(chosen.after===1||o.after>1)&&o.family!==chosen.family).length)
          assert.notEqual(selectComparison(options,[chosen.family]).family,chosen.family);
        for(const subset of [pool,...(chosen?[plausible(deck.pool,own.id,facts,chosen)]:[])]){
          for(const o of investigationOptions(card,known,subset)){assert.ok(!known.includes(o.index)&&o.after>0&&o.after<subset.length);investigations++}
        }
      }
    }
    const numberFields=card.clues.map(c=>c.field).filter(f=>['rank','supply','genesis','event_year','symbol_length'].includes(f));
    assert.equal(new Set(numberFields).size,numberFields.length);
    for(const clue of card.clues){assert.ok(clue.evidence.sourceUrl.startsWith('https://'));clues++;if(['word_count','symbol_length','name_first','name_last','symbol_first'].includes(clue.field))lexical++}
   }
   checked++;
  }
 }
 assert.equal(lexical,0);assert.ok(dimensions.size>=3);console.log(category,[...dimensions].sort().join(', '),snapshot.assets.length,'verified identities;',clues-lexical,'of',clues,'non-spelling clues');
}
console.log(checked,'packs;',subsets,'clue subsets;',relations,'useful comparisons;',investigations,'useful investigations checked');

