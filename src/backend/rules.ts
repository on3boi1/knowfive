export const RULES = Object.freeze({
  version: 'hackathon.1',
  capacities: [2, 3] as const,
  poolSize: { 2: 10, 3: 20 },
  packMs: 6000, openingMs: 30000, investigationMs: 120000, predictionMs: 30000,
  lobbyMs: 15 * 60_000, grant: 10000, entry: 100, feeBps: 500,
  saleMin: 10, saleMax: 50, saleStep: 10,
  confidence: [25, 50, 75, 100] as readonly number[],
  weeklyEntry: 500, weeklyWeights: [40, 25, 15, 12, 8],
  weeklyReleaseHourUTC: 12, weeklyEntryDay: 4, weeklyCloseDay: 5,
  pairLimit24h: 3, roomChatLimit: 80, messageLength: 220,
  guestSessionMs: 86400_000, registeredSessionMs: 3600_000,
});
export function durations(capacity:number) {
  return capacity===3 ? {openingMs:60000,investigationMs:180000,predictionMs:60000} : RULES;
}
export type Capacity = 2 | 3;
export type Mode = 'practice' | 'public' | 'private';
export class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
export function requireGame(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new GameError(message, status);
}
export function integer(value: unknown, min: number, max: number) {
  requireGame(typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max, 'Choose a valid number.');
  return value;
}
export function shortText(value: unknown, max: number, label: string) {
  requireGame(typeof value === 'string', 'Enter ' + label + '.');
  const text = value.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
  requireGame(text.length >= 1 && text.length <= max, 'Enter ' + label + ' (up to ' + max + ' characters).');
  return text;
}
export const score2 = (confidence: number, correct: boolean) => correct ? 2 * confidence : -confidence;
export const platformFee = (total: number) => Math.floor(total * RULES.feeBps / 10000);
export function distribute(net: number, weights: number[]) {
  if (!weights.length) return [];
  const denominator = weights.reduce((a,b) => a+b, 0);
  const shares = weights.map(w => Math.floor(net * w / denominator));
  const order = weights.map((w,i) => ({i, remainder: net * w % denominator})).sort((a,b) => b.remainder-a.remainder || a.i-b.i);
  const remaining = net - shares.reduce((a,b) => a+b, 0);
  for (let n=0; n<remaining; n++) shares[order[n].i]++;
  return shares;
}
