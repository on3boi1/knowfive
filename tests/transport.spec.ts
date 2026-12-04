import {mkdir,writeFile} from 'node:fs/promises';
import {verifyCommitment} from '../src/identity/commitment.ts';
import {test,expect,request,type APIRequestContext} from '@playwright/test';
const origin=process.env.KNOWFIVE_TEST_ORIGIN||'http://127.0.0.1:8787';
test('two independent guests play a real Worker match and submit feedback',async()=>{
 test.setTimeout(210000);
 const client=()=>request.newContext({baseURL:origin,extraHTTPHeaders:{Origin:origin}});
 const a=await client(),b=await client();
 async function call(c:APIRequestContext,path:string,data?:Record<string,unknown>){
 const r=data?await c.post('/api'+path,{data}):await c.get('/api'+path);
 expect(r.ok(),path+' HTTP '+r.status()).toBeTruthy();return await r.json()}
 try{
 const A=(await call(a,'/guest',{})).user.id,B=(await call(b,'/guest',{})).user.id;expect(A).not.toEqual(B);
 const room=await call(a,'/rooms',{mode:'private',category:'events',capacity:2}),url='/rooms/'+room.code;
 await call(b,'/rooms/join',{code:room.code});const act=(c:APIRequestContext,type:string,fields={})=>call(c,url+'/action',{...fields,type,id:crypto.randomUUID()});
 await act(a,'ready');await act(b,'ready');await act(a,'open');const rb=await act(b,'open');const ra=await call(a,url);
 expect(ra.own.id).not.toBe(rb.own.id);expect(ra.pool).toHaveLength(10);expect(ra.result).toBeNull();await act(a,'opening',{index:0});await act(b,'opening',{index:0});
 const off=(await act(a,'offer',{target:B,index:1})).offers[0];await act(b,'accept',{offer:off.id,index:1});await act(a,'confirm',{offer:off.id});
 const listing=(await act(b,'list',{subject:B,index:2,price:30})).listings[0];const purchased=await act(a,'buy',{listing:listing.id});
 expect(purchased.balance).toBe(9870);await act(a,'chat',{text:'Trade completed.'});expect((await call(b,url)).chat).toHaveLength(1);
 await Promise.resolve(new Promise(resolve=>setTimeout(resolve,Math.max(0,purchased.deadline-purchased.now+500))));
 await act(a,'predict',{guesses:[{target:B,candidate:rb.own.id,confidence:100}]});
 const result=await act(b,'predict',{guesses:[{target:A,candidate:ra.own.id,confidence:50}]});
 expect(result.phase).toBe('COMPLETE');expect(result.result.rankings[0].id).toBe(A);expect((await call(a,'/profile')).user.balance).toBe(10060);
 expect(verifyCommitment(result.result.payload,result.result.salt,result.result.digest)).toBe(true);
 expect(result.result.dealProof.digest).toBe(ra.commitment);
 expect(verifyCommitment(result.result.dealProof.payload,result.result.dealProof.salt,ra.commitment)).toBe(true);
 if(origin.startsWith('http://127.0.0.1'))await call(b,'/feedback',{text:'Local automated match completed.'});
 if(process.env.KNOWFIVE_TEST_EVIDENCE){await mkdir('.local',{recursive:true});await writeFile('.local/verified-duel.json',JSON.stringify({code:room.code,digest:result.result.digest,deal:ra.commitment,origin,at:new Date().toISOString()}))}
 }finally{await a.dispose();await b.dispose()}
});
