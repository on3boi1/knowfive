import {open,readFile,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {parseEnv} from 'node:util';
import {Connection,Keypair,LAMPORTS_PER_SOL} from '@solana/web3.js';
import {DEVNET_GENESIS} from '../src/identity/chain.ts';
const path='.dev.vars';execFileSync('git',['check-ignore','--quiet',path]);
const lock=path+'.sponsor-lock',held=await open(lock,'wx',0o600);
try{
 const config=parseEnv(await readFile(path,'utf8')),rpc=new Connection(config.SOLANA_DEVNET_RPC||'https://api.devnet.solana.com',{commitment:'confirmed',disableRetryOnRateLimit:true});
 if(await rpc.getGenesisHash()!==DEVNET_GENESIS)throw Error('Devnet genesis mismatch. Stopped before funding or signing.');
 let signer;
 if(config.SOLANA_DEVNET_SIGNER)signer=Keypair.fromSecretKey(Buffer.from(config.SOLANA_DEVNET_SIGNER,'base64'));
 else{signer=Keypair.generate();const fd=await open(path,'a');try{await fd.writeFile('\nSOLANA_DEVNET_SIGNER='+Buffer.from(signer.secretKey).toString('base64')+'\n');await fd.sync()}finally{await fd.close()}}
 console.log('Devnet sponsor address',signer.publicKey.toBase58());
 const balance=await rpc.getBalance(signer.publicKey);console.log('Devnet balance (lamports)',balance);
 if(balance<0.05*LAMPORTS_PER_SOL){
 try{const sig=await rpc.requestAirdrop(signer.publicKey,LAMPORTS_PER_SOL);console.log('Free Devnet airdrop requested',sig);}
 catch{console.error('The Devnet RPC faucet declined this funding request.');process.exitCode=2}
 }
}finally{await held.close();await unlink(lock)}

