import React,{useEffect,useRef} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {getIdentityToken,PrivyProvider,usePrivy,useIdentityToken} from '@privy-io/react-auth';
import {toSolanaWalletConnectors,useCreateWallet} from '@privy-io/react-auth/solana';
import {api,type Session} from './api';
import {message} from './ui';

let root:Root|undefined;
let signOut:(()=>Promise<void>)|undefined;
let creatingWallet:ReturnType<ReturnType<typeof useCreateWallet>['createWallet']>|undefined;
const config={
 loginMethods:['email','wallet'],
 appearance:{walletChainType:'solana-only'},
 externalWallets:{solana:{connectors:toSolanaWalletConnectors()}},
 embeddedWallets:{solana:{createOnLogin:'users-without-wallets'}}
} satisfies NonNullable<React.ComponentProps<typeof PrivyProvider>['config']>;

export async function logout(){await signOut?.();await api('/logout',{});root?.unmount();root=undefined}

export function signIn(id:string,done:(s:Session,address?:string)=>void,setup=false){
 if(!id)throw new Error('Account sign-in is unavailable.');
 if(!root){
  let el=document.getElementById('privy');
  if(!el){el=document.createElement('div');el.id='privy';document.body.appendChild(el)}
  root=createRoot(el);
 }
 root.render(<PrivyProvider appId={id} config={config}><Login key={crypto.randomUUID()} done={done} setup={setup}/></PrivyProvider>);
}

function Login({done,setup}:{done:(s:Session,address?:string)=>void;setup:boolean}){
 const {ready,authenticated,user,login,logout,getAccessToken}=usePrivy();
 const {identityToken}=useIdentityToken();
 const {createWallet}=useCreateWallet();
 const opened=useRef(false),sent=useRef(false);
 const latest=useRef(identityToken);
 const registered=useRef<Session|null>(null);
 const displayed=useRef<string|undefined>(undefined);
 const linked=user?.linkedAccounts.flatMap(account=>account.type==='wallet'&&account.chainType==='solana'?[account]:[])??[];
 const address=linked.find(account=>account.walletClientType==='privy')?.address??linked[0]?.address;
 const sync=useRef<((proof:string)=>void)|null>(null);
 latest.current=identityToken;
 useEffect(()=>{
  if(registered.current&&address&&address!==displayed.current){
   displayed.current=address;
   done(registered.current,address);
  }
 },[address,done]);
 useEffect(()=>{if(identityToken)sync.current?.(identityToken)},[identityToken]);
 useEffect(()=>{
  if(!ready)return;
  signOut=logout;
  if(!authenticated){if(!opened.current){opened.current=true;login()}return}
  if(!user||sent.current)return;
  sent.current=true;
  void (async()=>{
   const token=await getAccessToken();
   const initial=latest.current;
   const session=await api<Session>('/auth/privy',{token,identityToken:initial});
   const submitted=new Set(initial?[initial]:[]);
   sync.current=proof=>{
    if(submitted.has(proof))return;
    submitted.add(proof);
    void api('/auth/wallet',{identityToken:proof}).then(()=>done(session)).catch(()=>{
     submitted.delete(proof);
     message('Wallet verification is unavailable. Try refreshing it from your profile.');
    });
   };
   registered.current=session;
   displayed.current=address;
   done(session,address);
   if(latest.current)sync.current(latest.current);
   if(!setup)return;
   if(user.email&&!linked.length){
    // Privy rejects an additional embedded wallet by default.
    creatingWallet??=createWallet().finally(()=>{creatingWallet=undefined});
    const result=await creatingWallet;
    displayed.current=result.wallet.address;
    done(session,result.wallet.address);
   }
   const proof=await getIdentityToken();
   if(proof)sync.current(proof);
   else message('Privy did not return wallet verification. You can still copy an address shown in your profile.');
  })().catch(error=>message(error instanceof Error?error.message:'Wallet setup is unavailable. Try again from your profile.'));
 },[ready,authenticated,user,address,linked.length,done,setup,login,logout,getAccessToken,createWallet]);
 return null;
}
