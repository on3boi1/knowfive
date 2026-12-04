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
 const profiles:Record<string,string>={
   popcat:'Its meme switches between two pictures of a cat opening and closing its mouth.',
   notcoin:'A tap-to-earn game introduced people to the token.',
   constitutiondao:'Its community tried to buy an original printing of the US Constitution at auction.',
   'moo-deng':'A baby pygmy hippo at a Thai zoo inspired the coin.',
   'book-of-meme':'The artist behind it wanted to build a digital archive of memes.'
 };
 const entry=projects[row.id];
 const put=(field:string,text:string,url:string)=>{
   row.fields[field]=text;(row.fieldNotes??={})[field]=url;
 };
 if(profiles[row.id])put('origin_story',profiles[row.id],row.sourceUrl);
 if(entry)put('project_history',...entry);
 if(row.id==='bitcoin'){
   put('issuance_story','The block reward halves on a schedule, and supply stops at 21 million coins.','https://bitcoin.org/en/faq');
   put('origin_story','The inventor published under a name whose real identity remains unknown.','https://bitcoin.org/en/faq');
 }
 if(row.id==='dogecoin')put('issuance_story','Miners can keep earning new coins even after the original supply has been issued.','https://dogecoin.com/dogepedia/faq/');
 if(row.id==='ethereum')put('utility_story','Users price gas in gwei when paying to run smart contracts.','https://ethereum.org/gas/');
 if(row.id==='solana')put('utility_story','Each transaction signature carries a base fee measured in lamports.','https://solana.com/docs/core/fees');
}
