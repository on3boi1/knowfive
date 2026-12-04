import type {Observation} from './types.ts';

// Exact CoinGecko IDs distinguish native projects from namesakes, wrapped assets and forks.
const projects:Record<string,readonly [string,string]>={
 bitcoin:['The author of its white paper used the name Satoshi Nakamoto.','https://bitcoin.org/en/faq'],
 ethereum:['Validators deposit its native currency to help secure the network.','https://ethereum.org/en/eth/'],
 solana:['Its design uses proof of history to put events in order.','https://solana.com/news/proof-of-history'],
 dogecoin:['Its two founders turned a Shiba Inu meme into a currency in 2013.','https://dogecoin.com/dogepedia/articles/what-is-dogecoin/'],
 litecoin:['Its supply limit is four times Bitcoin’s.','https://litecoin.org/'],
 'usd-coin':['Circle issues it, with reserves backing its peg to the US dollar.','https://www.circle.com/usdc'],
 uniswap:['Its fourth protocol version lets developers add custom pool features called hooks.','https://blog.uniswap.org/uniswap-v4-is-here'],
 pepe:['The frog from Boy’s Club inspired its mascot.','https://www.pepe.vip/'],
 dogwifcoin:['Its mascot wears a knitted hat.','https://dogwifcoin.org/'],
 bonk:['The Solana community received half of its original supply in an airdrop.','https://bonk.fun/']
};
export function enrichProjectHistory(row:Observation){
 const entry=projects[row.id];
 if(!entry)return;
 row.fields.project_history=entry[0];
 row.fieldNotes={...row.fieldNotes,project_history:entry[1]};
}

