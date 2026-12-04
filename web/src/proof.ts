import {button,dialog,e} from './ui';
export type Envelope={payload:unknown;salt:string;digest:string};
type MatchProof=Envelope&{dealProof:Envelope};
type ChainStatus={status:string;signature?:string;asset?:string;explorer?:string;assetExplorer?:string};

function canonical(value:unknown):string {
 if(value===null||typeof value==='string'||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(typeof value==='object'&&value){
  const record=value as Record<string,unknown>;
  return '{'+Object.keys(record).sort().map(key=>JSON.stringify(key)+':'+canonical(record[key])).join(',')+'}';
 }
 throw Error('Invalid proof data.');
}
export async function verifies(proof:Envelope){
 if(!proof||!/^[0-9a-f]{64}$/.test(proof.salt)||!/^[0-9a-f]{64}$/.test(proof.digest))return false;
 const bytes=new TextEncoder().encode(canonical(['knowfive/commitment/v1',proof.salt,proof.payload]));
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')===proof.digest;
}
export async function showMatchProof(proof:MatchProof,observed:string|null){
 const [result,deal]=await Promise.all([verifies(proof),verifies(proof.dealProof)]);
 const tied=(proof.payload as {deal?:string})?.deal===proof.dealProof?.digest;
 const verified=result&&deal&&tied&&(!observed||observed===proof.dealProof.digest);
 const opening=observed?'Compared with the deal fingerprint this tab recorded during play.':'This tab first saw the deal after settlement.';
 dialog('Match verification',`<div class="receipt-detail"><h3>${verified?'Fingerprints match':'Verification failed'}</h3><p>${verified?'Your browser recomputed the deal and result using SHA-256.': 'The exported record could not be verified.'} ${e(opening)}</p><details><summary>Result fingerprint</summary><code>${e(proof.digest)}</code></details><div class="action-row">${button('download-proof','Export proof','book')}${button('chain-receipt','Devnet receipt','link')}</div></div>`);
}
export function showChainStatus(data:ChainStatus,kind:'claim'|'receipt',badge=''){
 const confirmed=data.status==='confirmed',pending=data.status==='pending';
 const wording=confirmed?'Finalized on Solana Devnet':pending?'Submitted to Solana Devnet':data.status;
 const anchor=(href:string|undefined,text:string)=>href&&/^https:\/\/explorer\.solana\.com\/(?:tx|address)\/[1-9A-HJ-NP-Za-km-z]+\?cluster=devnet$/.test(href)?`<a target="_blank" rel="noopener" href="${e(href)}">${text} ↗</a>`:'';
 dialog(kind==='claim'?'Achievement mint':'Devnet receipt',`<div class="receipt-detail"><p>${e(wording)}</p>${confirmed?anchor(data.explorer,'View transaction')+anchor(data.assetExplorer,'View achievement mint'):''}${pending?button(kind==='claim'?'claim':'chain-receipt','Refresh confirmation','clock',badge?'data-id="'+e(badge)+'"':''):''}</div>`);
}

