import type { CategoryId, DataEnvironment } from './types.ts';

interface Category {
  id: CategoryId;
  division: 'Crypto' | 'Culture';
  name: string;
  supported: boolean;
  reason?: string;
}
export const catalog: Category[] = [
  { id: 'cryptocurrencies', division: 'Crypto', name: 'Cryptocurrencies', supported: true },
  { id: 'nfts', division: 'Crypto', name: 'NFT Collections', supported: true },
  { id: 'events', division: 'Crypto', name: 'Crypto Events', supported: false, reason: 'Event dates and outcomes are awaiting independent historical sources.' },
  { id: 'protocols', division: 'Crypto', name: 'Blockchains and Protocols', supported: true },
  { id: 'memecoins', division: 'Crypto', name: 'Memecoins', supported: true },
  { id: 'music', division: 'Culture', name: 'Music', supported: true },
  { id: 'movies', division: 'Culture', name: 'Movies and TV', supported: true },
  { id: 'sports', division: 'Culture', name: 'Sports', supported: true },
  { id: 'general', division: 'Culture', name: 'General Knowledge', supported: true },
];
export function categoryAvailability(env: DataEnvironment): Category[] {
  return catalog.map((c) => {
    if (!c.supported || c.division === 'Culture' || env.COINGECKO_PRO_API_KEY) return {...c};
    if (c.id !== 'nfts' && env.COINGECKO_MODE === 'public') return {...c};
    return {...c, supported:false, reason: c.id === 'nfts' ? 'Collection markets require Analyst access.' : 'Market data access has not been configured.'};
  });
}
