export const e=(value:unknown):string=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
const paths:Record<string,string>={
  home:'<path d="m3 11 9-8 9 8v10h-6v-6H9v6H3z"/>',
  arena:'<path d="m3 3 5 2 12 13-2 2L5 8zM21 3l-5 2-3 4m-3 4-6 7m10-2 5-5M4 13l5 5"/>',
  drop:'<path d="m12 2 8 9c2 4 0 10-8 10S2 15 4 11z"/><path d="M9 15c0 2 2 3 4 3"/>',
  rankings:'<path d="M3 20v-7h5v7m1 0V5h6v15m1 0v-9h5v9"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  eye:'<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  cards:'<rect x="7" y="5" width="12" height="16" rx="2"/><path d="m4 15-1-11 10-1M10 9h6m-6 3h4"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',book:'<path d="M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4zm8 2v15"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  moon:'<path d="M21 13a9 9 0 0 1-10-10A9 9 0 1 0 21 13Z"/>',person:'<circle cx="12" cy="8" r="3.2"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m0-15a3 3 0 0 1 0 6m2 2a5 5 0 0 1 4 5v2"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18m-9-9c-6 6-6 12 0 18m0-18c6 6 6 12 0 18"/>',
  key:'<circle cx="8" cy="9" r="4"/><path d="m11 12 9 8m-4-3 2-2m-5 0 2-2"/>',
  previous:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  diamond:'<path d="m12 2 9 10-9 10-9-10z"/><path d="m8 12 4 4 4-4-4-4z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18m-13 4h3"/>',
  award:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7z"/>',check:'<path d="m4 13 5 5L20 6"/>',
  flip:'<path d="M4 10a8 8 0 0 1 14-4l2 2m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-2m0 5v-5h5"/>',
  signal:'<path d="M4 19v-3m5 3v-7m5 7V8m5 11V4"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',compare:'<path d="M4 8h14l-4-4m6 12H6l4 4"/>',
  shop:'<path d="M3 4h3l3 12h10l2-8H7"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  chat:'<path d="M4 4h16v12H9l-5 5z"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  crown:'<path d="m3 7 5 4 4-7 4 7 5-4-2 12H5z"/>',link:'<path d="m8 14-2 2a3 3 0 0 0 4 4l4-4a3 3 0 0 0 0-4m2-2 2-2a3 3 0 0 0-4-4l-4 4a3 3 0 0 0 0 4"/>',
  setting:'<path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="2.5" fill="var(--surface)"/><circle cx="16" cy="17" r="2.5" fill="var(--surface)"/>',
  flag:'<path d="M5 21V3m0 2c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>',volume:'<path d="m3 10 4 0 5-5v14l-5-5H3zm13-2a5 5 0 0 1 0 8"/>'
};
export const icon=(name:string)=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]??paths.diamond}</svg>`;
export const logo=()=>'<span class="brand-lockup" aria-label="KNOWFIVE"><i aria-hidden="true"></i><b aria-hidden="true"></b></span>';
export const kb=(n:number|undefined)=>((n??0)/100).toLocaleString('en',{minimumFractionDigits:0,maximumFractionDigits:2});
export const time=(value:string|number|undefined)=>value?new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
export const titleCase=(value:string)=>value.replace(/[_-]/g,' ').toLowerCase().replace(/^\w/g,x=>x.toUpperCase());
export const button=(action:string,label:string,symbol?:string,options='')=>`<button type="button" class="button" data-act="${e(action)}" ${options}>${symbol?icon(symbol):''}${e(label)}</button>`;
export const coin=()=>`<a class="credit" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">Powered by CoinGecko API</a>`;
export function safeExternal(s:unknown) {if(typeof s!=='string')return '';try{const u=new URL(s);return u.protocol==='https:'?e(u.href):''}catch{return ''}}
export function message(text:string){const el=document.getElementById('toast')!;el.textContent=text;el.hidden=false;window.clearTimeout(toastId);toastId=window.setTimeout(()=>{el.hidden=true},5200)}
let toastId=0;
export function dialog(title:string,content:string){const d=document.querySelector<HTMLDialogElement>('#dialog')!;d.innerHTML=`<div class="dialog-top"><h2 id="dialog-heading">${e(title)}</h2><button type="button" class="icon-btn" data-act="close-dialog" aria-label="Close">${icon('close')}</button></div><div class="dialog-body">${content}</div>`;if(!d.open)d.showModal();d.scrollTop=0}
export function closeDialog(){document.querySelector<HTMLDialogElement>('#dialog')?.close()}
export const disclaimer='KNOW Credits are complimentary, simulated game credits with no monetary value. They cannot be bought or redeemed. Hackathon edition rules and allocations may change.';
