import type {Observation} from './types.ts';
const ethereum='https://ethereum.org/ethereum-forks/';
const uni='https://blog.uniswap.org/';
type Row=[name:string,asset:string,date:string,type:string,theme:string,change:string,source:string];
// Dates are UTC. The project announcement or chain record establishes the milestone.
// The CoinGecko join supplies the related asset and its identity image, not the event date.
const rows:Row[]=[
 ['Bitcoin genesis block','bitcoin','2009-01-03','network launch','mining','It is block zero of the chain.','https://mempool.space/block/0'],
 ['First Bitcoin halving','bitcoin','2012-11-28','issuance change','mining','It cut the mining subsidy to 25 BTC.','https://mempool.space/block/210000'],
 ['Second Bitcoin halving','bitcoin','2016-07-09','issuance change','mining','It cut the mining subsidy to 12.5 BTC.','https://mempool.space/block/420000'],
 ['Third Bitcoin halving','bitcoin','2020-05-11','issuance change','mining','It cut the mining subsidy to 6.25 BTC.','https://mempool.space/block/630000'],
 ['Fourth Bitcoin halving','bitcoin','2024-04-20','issuance change','mining','Miners began receiving 3.125 BTC per block before fees.','https://mempool.space/block/840000'],
 ['Bitcoin SegWit activation','bitcoin','2017-08-24','protocol upgrade','transactions','Signature data moved into a separate witness structure.','https://bips.dev/141/'],
 ['Bitcoin Taproot activation','bitcoin','2021-11-14','protocol upgrade','transactions','Schnorr signatures became part of Bitcoin’s spending toolkit.','https://bips.dev/341/'],
 ['Ethereum crowdsale opens','ethereum','2014-07-22','token distribution','fundraising','People could buy ether before the network went live.',ethereum+'#ether-sale'],
 ['Frontier launch','ethereum','2015-07-30','network launch','smart contracts','This release brought the first live Ethereum network online.',ethereum+'#frontier'],
 ['The DAO fork','ethereum','2016-07-20','protocol upgrade','governance','A community split over recovery of ether led to two chains.',ethereum+'#dao-fork'],
 ['Byzantium','ethereum','2017-10-16','protocol upgrade','mining','Its changes included cutting the block reward from five ether to three.',ethereum+'#byzantium'],
 ['Beacon Chain genesis','ethereum','2020-12-01','network launch','staking','Proof-of-stake validators began running a parallel chain.',ethereum+'#beacon-chain-genesis'],
 ['Ethereum London upgrade','ethereum','2021-08-05','protocol upgrade','transactions','A base fee began to burn with each transaction.',ethereum+'#london'],
 ['The Merge','ethereum','2022-09-15','protocol upgrade','staking','Proof of stake replaced proof of work for Ethereum mainnet.',ethereum+'#paris'],
 ['Shapella','ethereum','2023-04-12','protocol upgrade','staking','Validators gained the ability to withdraw staked ether.',ethereum+'#shapella'],
 ['Dencun','ethereum','2024-03-13','protocol upgrade','scaling','Blobs gave rollups a new way to publish data.',ethereum+'#dencun'],
 ['Pectra','ethereum','2025-05-07','protocol upgrade','staking','Validators could consolidate balances beyond the old 32 ETH limit.',ethereum+'#pectra'],
 ['Uniswap v2 launch','uniswap','2020-05-18','protocol launch','trading','Liquidity pools could pair two ERC-20 tokens directly.',uni+'launch-uniswap-v2'],
 ['Uniswap v3 launch','uniswap','2021-05-05','protocol launch','trading','Liquidity providers could concentrate capital in a chosen price range.',uni+'launch-uniswap-v3'],
 ['Uniswap v4 launch','uniswap','2025-01-31','protocol launch','trading','Hooks let developers customize a pool’s swap behaviour.',uni+'uniswap-v4-is-here'],
 ['UNI introduction','uniswap','2020-09-16','token distribution','governance','Past protocol users were eligible for a governance-token allocation.',uni+'uni'],
 ['Unichain mainnet launch','uniswap','2025-02-11','network launch','scaling','An exchange protocol’s own layer-two network opened to the public.',uni+'unichain-mainnet-is-here'],
 ['USDC launch','usd-coin','2018-09-26','token launch','stablecoins','Circle and CENTRE introduced a way to tokenize US dollars.','https://www.circle.com/blog/usd-coin-launches-with-wide-ecosystem-support'],
 ['Euro Coin announcement','euro-coin','2022-06-16','token announcement','stablecoins','Circle announced a stablecoin backed by euro reserves.','https://www.circle.com/pressroom/circle-announces-a-fully-reserved-euro-backed-stablecoin-euro-coin-euroc'],
 ['Solana Mainnet Beta launch','solana','2020-03-16','network launch','validators','The genesis block started the beta network for SOL.','https://solana.com/news/june-newsletter'],
];
export const eventCoins=[...new Set(rows.map(r=>r[1]))];
export function eventAssets(coins:Observation[]):Observation[]{
 return rows.flatMap(([name,asset,date,type,theme,change,sourceUrl])=>{
 const coin=coins.find(c=>c.id===asset);if(!coin)return [];
 return [{id:'event-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,symbol:coin.symbol,image:coin.image,observedAt:coin.observedAt,sourceUrl,
 fields:{event_project:coin.name,event_year:Number(date.slice(0,4)),event_era:Number(date.slice(0,4))<2020?'2010s or earlier':'2020s',event_type:type,event_theme:theme,event_change:change,event_time:Date.parse(date+'T00:00:00Z'),event_date:date,asset_id:coin.id},
 fieldNotes:{event_project:'Asset identity matched to CoinGecko ID '+coin.id+' at '+coin.sourceUrl,event_time:'UTC calendar date in the cited event record.'}}];
 });
}

