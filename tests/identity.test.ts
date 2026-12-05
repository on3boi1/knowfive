import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportSPKI,SignJWT} from 'jose';
import {Keypair,Transaction} from '@solana/web3.js';
import {TOKEN_2022_PROGRAM_ID} from '@solana/spl-token';
import {verifyAccessToken,verifyLinkedWallet} from '../src/identity/privy.ts';
import {prepareDevnetOperation,MEMO_PROGRAM,memoFor} from '../src/identity/chain.ts';
import {achievementCatalog,earnedAchievements} from '../src/identity/achievements.ts';
import {makeCommitment,verifyCommitment} from '../src/identity/commitment.ts';
import {operationView} from '../src/identity/operations.ts';

test('Privy verifies an access session and binds the Solana wallet to the same identity',async()=>{
 const keys=await generateKeyPair('ES256',{extractable:true}),id='application_fixture',did='did:privy:qa';
 const env={PRIVY_APP_ID:id,PRIVY_VERIFICATION_KEY:await exportSPKI(keys.publicKey)};
 const jwt=(extra:Record<string,unknown>,audience=id)=>new SignJWT(extra).setProtectedHeader({alg:'ES256',typ:'JWT'}).setIssuer('privy.io').setAudience(audience).setSubject(did).setIssuedAt().setExpirationTime('1h').sign(keys.privateKey);
 const access=await jwt({sid:'qa-session'});assert.equal((await verifyAccessToken(access,env)).did,did);
 await assert.rejects(verifyAccessToken(await jwt({sid:'qa'},'other-app'),env));
 const address=Keypair.generate().publicKey.toBase58();
 const identity=await jwt({linked_accounts:JSON.stringify([{type:'wallet',chain_type:'solana',wallet_client_type:'privy',address}])});
 const wallet=await verifyLinkedWallet(identity,did,env);assert.equal(wallet?.address,address);
 const external=Keypair.generate().publicKey.toBase58();
 const withBoth=await jwt({linked_accounts:JSON.stringify([
  {type:'wallet',chain_type:'solana',wallet_client_type:'phantom',address:external},
  {type:'wallet',chain_type:'solana',wallet_client_type:'privy',address}
 ])});
 assert.equal((await verifyLinkedWallet(withBoth,did,env)).address,address);
 assert.equal((await verifyLinkedWallet(await jwt({linked_accounts:'[]'}),did,env)).address,null);
 await assert.rejects(verifyLinkedWallet(identity,'did:privy:another',env));await assert.rejects(verifyAccessToken(identity,env));
});
test('Devnet wire transactions sign an immutable one-of-one and the sealed match digest',async()=>{
 const payer=Keypair.generate(),recipient=Keypair.generate().publicKey.toBase58();
 const rpc={getLatestBlockhash:async()=>({blockhash:Keypair.generate().publicKey.toBase58(),lastValidBlockHeight:200}),getMinimumBalanceForRentExemption:async()=>5000000};
 const badge=achievementCatalog[0],request={key:'claim:fixture:genesis',kind:'claim' as const,owner:'fixture',target:badge.id,wallet:recipient,badge};
 const mint=await prepareDevnetOperation(rpc,payer,request,'https://knowfive.pages.dev');
 const retry=await prepareDevnetOperation(rpc,payer,request,'https://knowfive.pages.dev');assert.equal(mint.asset,retry.asset);assert.notEqual(mint.signature,retry.signature);
 const tx=Transaction.from(Buffer.from(mint.wire,'base64'));assert.ok(tx.verifySignatures());assert.ok(tx.instructions.some(i=>i.programId.equals(TOKEN_2022_PROGRAM_ID)));
 const proof=makeCommitment({rank:1});assert.ok(verifyCommitment({rank:1},proof.salt,proof.digest));assert.equal(verifyCommitment({rank:2},proof.salt,proof.digest),false);
 const receipt=await prepareDevnetOperation(rpc,payer,{kind:'receipt',key:'receipt:fixture',target:proof.digest,owner:'arena'},'https://knowfive.pages.dev');
 const anchor=Transaction.from(Buffer.from(receipt.wire,'base64'));assert.ok(anchor.verifySignatures());
 assert.equal(anchor.instructions.find(i=>i.programId.toBase58()===MEMO_PROGRAM)?.data.toString(),memoFor(proof.digest));
 assert.ok(earnedAchievements({matches:1}).has('genesis'));assert.ok(!earnedAchievements({matches:0}).has('genesis'));
 assert.equal(operationView({...mint,kind:'claim',state:'pending'})?.explorer,undefined);
 assert.match(operationView({...mint,kind:'claim',state:'confirmed'})!.assetExplorer!,/cluster=devnet$/);
});

