import React,{useEffect,useRef} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {PrivyProvider,usePrivy,useIdentityToken} from '@privy-io/react-auth';
import {toSolanaWalletConnectors} from '@privy-io/react-auth/solana';
import {api,type Session} from './api';
import {message} from './ui';
let root:Root|undefined;
let signOut:(()=>Promise<void>)|undefined;
export async function logout(){await signOut?.();await api('/logout',{});root?.unmount();root=undefined}
export function signIn(id:string,done:(s:Session)=>void){
 if(!id)throw new Error('Account sign-in is unavailable.');
 if(!root){let el=document.getElementById('privy');if(!el){el=document.createElement('div');el.id='privy';document.body.appendChild(el)}root=createRoot(el)}
 root.render(<PrivyProvider appId={id} config={{loginMethods:['email','wallet'],appearance:{walletChainType:'solana-only'},externalWallets:{solana:{connectors:toSolanaWalletConnectors()}},embeddedWallets:{solana:{createOnLogin:'users-without-wallets'}}}}><Login key={crypto.randomUUID()} done={done}/></PrivyProvider>)
}
function Login({done}:{done:(s:Session)=>void}){
 const {ready,authenticated,login,logout,getAccessToken}=usePrivy(),{identityToken}=useIdentityToken();
 const opened=useRef(false),sent=useRef(false),registered=useRef(false),latest=useRef(identityToken);latest.current=identityToken;
 const bindWallet=(proof:string)=>api('/auth/wallet',{identityToken:proof}).catch(()=>message('Your account is ready. Reopen sign-in to refresh wallet verification.'));
 useEffect(()=>{if(registered.current&&identityToken)void bindWallet(identityToken)},[identityToken]);
 useEffect(()=>{if(!ready)return;signOut=logout;if(!authenticated){if(!opened.current){opened.current=true;login()}return}
 if(sent.current)return;sent.current=true;
 void getAccessToken().then(token=>api<Session>('/auth/privy',{token,identityToken})).then(s=>{registered.current=true;done(s);if(latest.current&&latest.current!==identityToken)void bindWallet(latest.current)}).catch(e=>{sent.current=false;message(e.message)});},[ready,authenticated,identityToken,done,login,logout,getAccessToken]);
 return null;
}
