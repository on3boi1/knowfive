import test from 'node:test';
import assert from 'node:assert/strict';
import {canRotate,nextInspection} from '../web/src/showcase.ts';
import {overview,introduction,phaseTip} from '../web/src/learn.ts';

test('inspection switches on a new card, dismisses on a second tap and respects every pause',()=>{
 assert.equal(nextInspection(0,'pinned',2),2);assert.equal(nextInspection(2,'pinned',2),null);
 assert.equal(nextInspection(0,'hover',0),0);
 for(const args of [[false,false,false,null,false],[true,true,false,null,false],[true,false,true,null,false],[true,false,false,0,false],[true,false,false,null,true]] as const)assert.equal(canRotate(...args as [boolean,boolean,boolean,number|null,boolean]),false);
 assert.equal(canRotate(true,false,false,null,false),true);
});
test('first-visit example and contextual guidance explain scoring and sealed exchange',()=>{
 assert.match(overview,/secret crypto card with five clues/);assert.match(introduction(),/Dogecoin/);assert.match(introduction(),/lose 50/);
 assert.match(phaseTip('INVESTIGATION','offers'),/hidden until both agree/);
 assert.match(phaseTip('PREDICTION','intel'),/wrong/);assert.equal(phaseTip('COMPLETE','market'),'');
});
