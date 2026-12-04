import assert from 'node:assert/strict';
import test from 'node:test';
import {dismissExpiredAction} from '../web/src/phase-dialog.ts';

test('a reveal action expires on a server phase change while unrelated dialogs remain open',()=>{
 for(const [next,control,closed] of [['OPENING','submit-opening',false],['INVESTIGATION','submit-opening',true],['INVESTIGATION','rules',false],['PREDICTION','offer-clue',true]] as const){
   let calls=0;
   const dialog={open:true,close:()=>calls++,querySelector:(selector:string)=>selector.includes('"'+control+'"')?{}:null};
   dismissExpiredAction('OPENING',next,dialog as unknown as HTMLDialogElement);
   assert.equal(calls,Number(closed));
 }
});
