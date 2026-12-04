import type {Candidate,Clue} from './api';
import {e,icon} from './ui';
export const categoryLabel:Record<string,string>={cryptocurrencies:'Cryptocurrency',nfts:'NFT collection',protocols:'Protocol',memecoins:'Memecoin',events:'Crypto event',music:'Music',movies:'Film',sports:'Football',general:'Culture'};
const brands:Record<string,[string,string]>={bitcoin:['#ffba59','#67380f'],solana:['#91f7d0','#43347d'],ethereum:['#c4c9ff','#424577'],'ethereum-merge':['#b6c7ff','#354779'],dogecoin:['#f0d576','#534524'],cryptopunks:['#9fe1ef','#3a5464'],'mad-lads':['#f49d87','#713524'],'usd-coin':['#8bcaff','#174c7a']};
const inks=[['#a7eadd','#29534d'],['#e1bcfb','#574069'],['#a8d9ff','#395579'],['#ded1a2','#61512b'],['#f6bb9e','#723e33'],['#c5e894','#415830']];
const kinds:Record<string,string>={sports:'pitch',music:'sound',movies:'film',nfts:'collection',events:'archive',protocols:'network',memecoins:'mint',cryptocurrencies:'coin'};
export const examples=[
 {id:'bitcoin',name:'Bitcoin',symbol:'BTC',image:'/identities/bitcoin.webp',category:'cryptocurrencies',source:'https://bitcoin.org/en/how-it-works',clues:['Anyone can inspect the public ledger.','Miners compete to add each block.','The block reward falls roughly every four years.','Its smallest unit is a satoshi.','A pseudonymous author set out the design in 2008.']},
 {id:'cryptopunks',name:'CryptoPunks',symbol:'PUNK',image:'/identities/cryptopunks.webp',category:'nfts',source:'https://www.coingecko.com/en/nft/cryptopunks',clues:['The collection lives on Ethereum.','The portraits double as profile pictures.','There are 10,000 distinct characters.','Each portrait fits a 24-by-24 pixel grid.','Larva Labs released the collection in 2017.']},
 {id:'ethereum-merge',name:'The Merge',symbol:'2022',image:'/identities/ethereum.webp',category:'events',source:'https://ethereum.org/en/roadmap/merge/',clues:['It was a change to an existing blockchain.','Activity on the original network carried over.','Validators took over the work of miners.','The Beacon Chain was central to the transition.','It happened on 15 September 2022.']},
 {id:'dogecoin',name:'Dogecoin',symbol:'DOGE',image:'/identities/dogecoin.webp',category:'memecoins',source:'https://dogecoin.com/dogepedia/articles/what-is-dogecoin/',clues:['It began as a joke between two engineers.','Its mascot comes from a Japanese dog breed.','Miners secure its own blockchain.','Its fans became known for tipping online.','Billy Markus and Jackson Palmer launched it in 2013.']},
 {id:'solana',name:'Solana',symbol:'SOL',image:'/identities/solana.webp',category:'protocols',source:'https://www.coingecko.com/en/coins/solana',clues:['Developers can publish programs on this network.','Validators participate in proof of stake.','It hosts the Mad Lads collection.','Its native token pays transaction fees.','Its design includes a clock called proof of history.']}
];
export const upcoming=(cat:string)=>['sports','movies','music','general'].includes(cat);
function stamp(id:string){let h=7;for(const c of id)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;return h}
function imageUrl(value:string|undefined){
 if(!value)return '';
 if(/^\/identities\/[A-Za-z0-9_-]+\.webp$/.test(value))return value;
 try{const u=new URL(value);if(['assets.coingecko.com','coin-images.coingecko.com','nft-images.coingecko.com'].includes(u.hostname)&&u.protocol==='https:')return u.href}catch{}
 return '';
}
function shell(c:Candidate,category:string,face:string,body:string){
 const colors=brands[c.id]||inks[stamp(c.id)%inks.length],kind=kinds[category]||'coin';
 return `<div class="foil-card face-${face} kind-${kind}" data-card-id="${e(c.id)}" style="--foil:${colors[0]};--shade:${colors[1]}"><div class="foil-liner">${body}</div></div>`;
}
const mark='<span class="card-seal" aria-hidden="true"></span>';
const top=(cat:string,label:string)=>`<div class="foil-head"><span>${mark}KNOWFIVE</span><span>${e(label)}</span></div>`;
export function cardFront(c:Candidate,category:string,context:'private'|'gallery'|'reveal'='private'){
 const img=imageUrl(c.image),big=c.name.length>28?'small-name':c.name.length>15?'long-name':'';
 const foot=context==='gallery'&&upcoming(category)?'Coming soon':context==='gallery'?'Crypto collection':context==='reveal'?'Revealed':'Private identity';
 return shell(c,category,'front',top(category,categoryLabel[category]||category)+`<div class="identity-window"><div class="asset-engraving" aria-hidden="true"></div><i class="die-ring" aria-hidden="true"></i><span class="asset-fallback" aria-hidden="true">${e(c.symbol.slice(0,4))}</span>${img?`<img class="identity-image" src="${e(img)}" alt="" decoding="async" referrerpolicy="no-referrer" data-identity-image draggable="false">`:''}<span class="print-corner TL"></span><span class="print-corner BR"></span></div><div class="foil-caption"><div class="card-code"><i></i>${e(c.symbol)}</div><strong class="asset-name ${big}">${e(c.name)}</strong><div class="foil-foot"><span>${context==='private'?icon('lock'):mark}${e(foot)}</span><span class="foil-bars" aria-hidden="true"></span></div></div>`);
}
export const strength=(weight:number)=>['','Common','Uncommon','Significant','Critical','Exposing'][weight]||'Clue';
export function weightMark(weight:number){return `<span class="weight" aria-label="${weight} of 5 · ${e(strength(weight))}">${[1,2,3,4,5].map(i=>`<i class="${i<=weight?'lit':''}"></i>`).join('')}</span>`}
export function cardBack(c:Candidate,category:string,clues:Clue[]|string[],sample=false){
 const dossier=clues.map((q,i)=>{const str=typeof q==='string',text=str?q:q.text;
 const label=String(i+1).padStart(2,'0');
 const lead=`<span class="clue-no">${label}</span><span class="clue-copy">${!str?`<span class="dossier-key">${q.public?'Public clue':'Private · '+strength(q.weight)} ${weightMark(q.weight)}</span>`:''}<span>${e(text)}</span></span>`;
 return sample?`<div class="dossier-row">${lead}</div>`:`<button data-act="clue-menu" data-id="${i}" type="button" class="dossier-row">${lead}<span class="dossier-arrow">›</span></button>`;
 }).join('');
 return shell(c,category,'back',top(category,sample&&upcoming(category)?'Coming soon':'Clue file')+`<div class="dossier-title"><span>${e(categoryLabel[category]||category)}</span><strong>${e(c.name)}</strong></div><div class="dossier-rows">${dossier}</div><div class="foil-foot"><span>${icon(sample?'cards':'lock')}${sample?'Showcase dossier':'Private dossier'}</span><span class="foil-bars"></span></div>`);
}
export function cardGallery() {
 const cards=examples.map((c,i)=>`<div class="exhibit-card" data-exhibit="${i}" data-slot="${i>2?i-5:i}" aria-hidden="true">
  <div class="turntable"><div class="specimen-a">${cardFront(c,c.category,'gallery')}</div><div class="specimen-b">${cardBack(c,c.category,c.clues,true)}</div></div></div>`);
 const targets=examples.map((c,i)=>`<button class="card-hit" type="button" data-hit="${i}" data-slot="${i>2?i-5:i}" data-act="select-art" data-id="${i}" aria-label="Inspect ${e(c.name)}" aria-expanded="false"></button>`);
 return cards.join('')+`<div class="hit-plane">${targets.join('')}</div><span class="sr-only" data-inspected-description></span>`;
}
export function updateGallery(active:number,inspected:number|null=null){
 const stage=document.querySelector<HTMLElement>('.vault');
 if(!stage)return;
 const shown=inspected??active,c=examples[shown];
 stage.dataset.world=c.category;stage.classList.toggle('inspecting',inspected!==null);
 document.documentElement.dataset.world=c.category;
 for(const el of stage.querySelectorAll<HTMLElement>('[data-exhibit],[data-hit]')){
  const i=Number(el.dataset.exhibit??el.dataset.hit),slot=(i-active+7)%5-2;
  el.dataset.slot=String(slot);el.classList.toggle('in-hand',i===inspected);
  if(el instanceof HTMLButtonElement){
   el.tabIndex=slot===0||i===inspected?0:-1;el.setAttribute('aria-expanded',String(i===inspected));
   if(i===inspected)el.setAttribute('aria-describedby','inspected-description');else el.removeAttribute('aria-describedby');
  }
 }
 for(const plate of stage.querySelectorAll<HTMLElement>('[data-scenery]')){
  const selected=plate.dataset.scenery===c.category;
  if(selected)plate.dataset.loaded='';
  plate.classList.toggle('in-focus',selected);
 }
 const position=stage.querySelector('[data-gallery-position]'),label=stage.querySelector('[data-gallery-label]'),description=stage.querySelector<HTMLElement>('[data-inspected-description]');
 if(position)position.textContent='0'+(shown+1)+' / 05';if(label)label.textContent=categoryLabel[c.category];
 if(description){description.id='inspected-description';description.textContent=inspected===null?'':c.name+'. '+c.clues.join(' ')}
}
/** The collection reader contains public examples only. Match dossiers stay in the room. */
export function inspection(active:number){
 const c=examples[active];
 return `<div class="evidence-reader" data-world="${e(c.category)}">
  <div class="reader-stage"><div class="gallery-inspection" data-reader-face="front"><div class="reader-turn">
   <div class="reader-front">${cardFront(c,c.category,'gallery')}</div>
   <div class="reader-back" aria-hidden="true">${cardBack(c,c.category,c.clues,true)}</div>
  </div></div><button class="reader-flip" data-act="reader-flip">${icon('flip')} Flip card</button></div>
  <section class="reader-clues" aria-label="Five clues"><div class="reader-label"><span class="cuts" aria-hidden="true"></span> Five clues</div>
  ${c.clues.map((clue,i)=>`<details class="sealed-clue"><summary><b>0${i+1}</b><span>Clue ${i+1}</span><i aria-hidden="true"></i>${icon('next')}</summary><p>${e(clue)}</p></details>`).join('')}
  <a class="reader-source" href="${e(c.source)}" rel="noopener" target="_blank">${icon('book')} Verify the source ↗</a></section></div>`;
}
