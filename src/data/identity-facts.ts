import type {FieldValue,Observation} from './types.ts';

import {collectionFacts} from './collection-facts.ts';

type Json=Record<string,any>;
export type IdentityProfile={id:string;image:string;fields:Record<string,FieldValue>;observedAt:string;sourceUrl:string};
export function providerImage(value:unknown){
 if(!value||typeof value!=='string')return '';
 try{const u=new URL(value);return u.protocol==='https:'&&['coin-images.coingecko.com','assets.coingecko.com','nft-images.coingecko.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function strip(html:unknown){return typeof html==='string'?html.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim():''}
const contexts=[
 [/\bproof[- ]of[- ]history\b/i,'proof of history'],[/\bzero[- ]knowledge\b/i,'zero-knowledge proofs'],
 [/\bShiba Inu\b/i,'the Shiba Inu dog'],[/\bdogecoin\b/i,'Dogecoin'],[/\bpepe the frog\b/i,'Pepe the Frog'],
 [/\b[pP]roof[- ]of[- ][wW]ork\b/,'proof of work'],[/\bproof[- ]of[- ]stake\b/i,'proof of stake'],
 [/\bdecentralized exchange\b/i,'decentralized exchanges'],[/\bsmart contracts?\b/i,'smart contracts'],
 [/\btokeni[sz]ed (?:real[- ]world assets?|treasur(?:y|ies))\b/i,'tokenized real-world assets'],
 [/\bgovernance token\b/i,'a governance token'],[/\blending\b/i,'lending'],[/\boracles?\b/i,'oracles'],
 [/\bliquid staking\b/i,'liquid staking'],[/\brollups?\b/i,'rollups'],[/\bprivacy\b/i,'privacy'],
 [/\bpixel(?:ated|[- ]art)?\b/i,'pixel art'],[/\bgenerative art\b/i,'generative art'],[/\bavatars?\b/i,'avatars'],
 [/\bhand[- ]drawn\b/i,'hand-drawn artwork'],[/\banime\b/i,'anime'],[/\bmetaverse\b/i,'the metaverse'],
 [/\bpenguins?\b/i,'penguins'],[/\bapes?\b/i,'apes'],[/\bmonkeys?\b/i,'monkeys'],[/\bpixels?\b/i,'pixels'],[/\bcats?\b/i,'cats'],[/\bdogs?\b/i,'dogs'],
 [/\bLarva Labs\b/i,'Larva Labs'],[/\bYuga Labs\b/i,'Yuga Labs'],[/\bArt Blocks\b/i,'Art Blocks'],[/\bhand[- ]painted\b/i,'hand-painted art'],
 [/\bvirtual land\b/i,'virtual land'],[/\btrading cards?\b/i,'trading cards'],[/\bartists?\b/i,'artists'],[/\bgames?\b/i,'games'],
 [/\bprofile pictures?\b|\bPFPs?\b/i,'profile pictures'],[/\bon[- ]chain\b/i,'onchain activity'],
] as const;
const familyPatterns=[
 [/^layer 1\b/i,'layer-one blockchains'],[/^layer 2\b/i,'layer-two scaling'],[/stablecoins?/i,'stablecoins'],
 [/^meme\b/i,'memecoins'],[/^smart contract platform$/i,'smart-contract platforms'],
 [/decentrali[sz]ed finance|\bdefi\b/i,'decentralized finance'],[/privacy coins?/i,'privacy coins'],
 [/exchange-based tokens?/i,'exchange tokens'],[/liquid staking/i,'liquid staking'],[/real world assets?/i,'real-world assets'],
 [/decentralized exchange/i,'decentralized exchanges'],[/artificial intelligence/i,'artificial intelligence'],
 [/gaming|gamefi/i,'blockchain gaming'],[/payment/i,'payments'],[/oracle/i,'oracles'],
 [/dog-themed/i,'dog-themed coins'],[/cat-themed/i,'cat-themed coins'],[/frog-themed/i,'frog-themed coins'],
 [/^proof of (stake|work)/i,'consensus protocols']
] as const;
const chainNames:Record<string,string>={ethereum:'Ethereum',solana:'Solana',bitcoin:'Bitcoin','base':'Base','binance-smart-chain':'BNB Smart Chain','polygon-pos':'Polygon','arbitrum-one':'Arbitrum One','avalanche':'Avalanche',tron:'Tron','optimistic-ethereum':'Optimism','the-open-network':'The Open Network',sui:'Sui',cardano:'Cardano',ronin:'Ronin',flow:'Flow',abstract:'Abstract',starknet:'Starknet',aptos:'Aptos'};
export function chainName(v:string){return chainNames[v]??v.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())}
export function identityProfile(raw:Json,nft:boolean,observedAt:string):IdentityProfile{
 const fields:Record<string,FieldValue>={},terms:string[]=Array.isArray(raw.categories)?raw.categories.filter((v:unknown)=>typeof v==='string'):[];
 const desc=strip(typeof raw.description==='string'?raw.description:raw.description?.en);
 const image=providerImage(raw.image?.large??raw.image?.small_2x??raw.image?.small??raw.image);
 const sourceUrl='https://www.coingecko.com/en/'+(nft?'nft/':'coins/')+encodeURIComponent(raw.id);
 const topics=contexts.filter(([pattern,term])=>pattern.test(desc)&&!String(raw.name).toLowerCase().includes(term.toLowerCase())).map(([,term])=>term);
 if(topics.length)fields.context=topics;
 if(nft){Object.assign(fields,collectionFacts(raw.id,desc));if(raw.asset_platform_id)fields.network=chainName(raw.asset_platform_id);if(raw.native_currency_symbol)fields.denomination=String(raw.native_currency_symbol).toUpperCase();}
 else{
 const sectors=familyPatterns.filter(([re])=>terms.some(t=>re.test(t))).map(([,group])=>group);
 if(sectors.length)fields.sector=sectors;
 const ecosystems=terms.filter(v=>/ Ecosystem$/i.test(v)&&v.length<48).map(v=>v.replace(/ Ecosystem$/i,''));
 if(ecosystems.length)fields.ecosystem=ecosystems;
 const protocols=terms.filter(v=>/^Proof of (Work|Stake)\b/i.test(v)).map(t=>/Stake/i.test(t)?'proof of stake':'proof of work');
 if(protocols.length)fields.consensus=protocols;
 const platforms=Object.entries(raw.platforms??{}).filter(([key,addr])=>key&&typeof addr==='string'&&addr.length>1).map(([key])=>chainName(key));
 if(platforms.length)fields.contract_chain=platforms;
 if(raw.asset_platform_id)fields.primary_chain=chainName(raw.asset_platform_id);
 if(typeof raw.genesis_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.genesis_date))fields.genesis=Number(raw.genesis_date.slice(0,4));
 if(typeof raw.hashing_algorithm==='string'&&raw.hashing_algorithm.length<=50)fields.hashing=raw.hashing_algorithm;
 }
 return {id:raw.id,image,fields,observedAt,sourceUrl};
}
export function mergeProfile(asset:Observation,p:IdentityProfile){
 if(p.id!==asset.id)return;
 Object.assign(asset.fields,p.fields);if(p.image)asset.image=p.image;
 asset.fieldNotes??={};for(const name of Object.keys(p.fields))asset.fieldNotes[name]='CoinGecko identity profile, retrieved '+p.observedAt+' from '+p.sourceUrl;
}

