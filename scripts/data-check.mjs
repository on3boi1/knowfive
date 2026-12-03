// Prints only availability, counts and field presence. Never prints headers, credentials or raw responses.
const key = process.env.COINGECKO_PRO_API_KEY;
if (!key) {console.error('Set the server-only COINGECKO_PRO_API_KEY to check Analyst access.'); process.exit(2);}
const origin='https://pro-api.coingecko.com/api/v3';
const headers={'x-cg-pro-api-key':key,'Accept':'application/json'};
const rows=[];
async function request(label,path,count) {
  try {
    const r=await fetch(origin+path,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    const entry={endpoint:label,status:r.status};
    rows.push(entry);
    if(!r.ok) return;
    const obj=await r.json();
    const n=count(obj);
    entry.records=typeof n==='number' ? n : n ? 1 : 0;
    return obj;
  } catch {rows.push({endpoint:label,status:'network or invalid JSON'});}
}
const markets=await request('coin markets','/coins/markets?vs_currency=usd&per_page=25&page=1&price_change_percentage=7d',x=>x.filter(r=>r.id && Number.isFinite(r.market_cap) && r.last_updated).length);
if(markets) {
  await request('category id map','/coins/categories/list',x=>x.filter(c=>['meme-token','layer-1'].includes(c.category_id)).length);
  await request('coin metadata','/coins/solana?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false',x=>x.id==='solana' && Array.isArray(x.categories));
  await request('coin market chart','/coins/solana/market_chart?vs_currency=usd&days=7',x=>x.prices?.length);
  await request('coin OHLC','/coins/solana/ohlc?vs_currency=usd&days=7',x=>x.length);
  await request('trending list','/search/trending',x=>x.coins?.length);
  const nft=await request('NFT markets','/nfts/markets?per_page=25&page=1',x=>x.filter(r=>r.id && Number.isFinite(r.floor_price?.usd)).length);
  if(nft?.[0]?.id) {
    const id=encodeURIComponent(nft[0].id);
    await request('NFT collection metadata','/nfts/'+id,x=>!!x.contract_address);
    await request('NFT market chart','/nfts/'+id+'/market_chart?days=7',x=>x.floor_price_usd?.length);
  }
  const pools=await request('Solana pools and token identifiers','/onchain/networks/solana/pools?include=base_token,quote_token',x=>x.data?.length);
  const address=pools?.data?.[0]?.attributes?.address;
  if(address && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    await request('Solana daily pool OHLCV','/onchain/networks/solana/pools/'+address+'/ohlcv/day?aggregate=1&limit=7&currency=usd',x=>x.data?.attributes?.ohlcv_list?.length);
  }
}
console.log(JSON.stringify({checkedAt:new Date().toISOString(),provider:'CoinGecko Pro',checks:rows},null,2));
if(!markets) process.exitCode=1;
