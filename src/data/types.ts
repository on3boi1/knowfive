export type FieldValue = string | number | string[];
export type CategoryId = 'cryptocurrencies' | 'memecoins' | 'protocols' | 'nfts' | 'events' | 'music' | 'movies' | 'sports' | 'general';
export interface Observation {
  id: string;
  name: string;
  symbol: string;
  fields: Record<string, FieldValue>;
  image?: string;
  sourceUrl: string;
  observedAt: string;
  revision?: number;
  contract?: string;
  fieldNotes?: Record<string, string>;
}
export interface Snapshot {
  id: string;
  category: CategoryId;
  asOf: string;
  source: string;
  assets: Observation[];
  endpoints: string[];
  expiresAt: number;
}
export interface Clue {
  id: string;
  text: string;
  weight: number;
  field: string;
  rule: string;
  evidence: {
    value: FieldValue;
    matched: number;
    candidates: number;
    bits: number;
    matches: string[];
    observedAt: string;
    sourceUrl: string;
    detail?: string;
  };
}
export interface Card extends Observation {
  category: CategoryId;
  clues: Clue[];
}
export interface Deck {
  id: string;
  category: CategoryId;
  asOf: string;
  source: string;
  pool: Card[];
  assigned: string[];
}
export interface DataEnvironment {
  COINGECKO_PRO_API_KEY?: string;
  COINGECKO_MODE?: string;
  DB?: {
    prepare(sql: string): {
      bind(...args: (number | string | null)[]): {
        first<T>(): Promise<T | null>;
        run(): Promise<{meta?: {changes?: number}}>;
      };
    };
  };
}
