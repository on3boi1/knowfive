import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Canonical JSON uses UTF-16 key order and ECMAScript's finite-number/string encoding. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let i = 0; i < value.length; i++) items.push(canonicalJson(value[i]));
    return '[' + items.join(',') + ']';
  }
  if (typeof value === 'object' && value && [null, Object.prototype].includes(Object.getPrototypeOf(value))) {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(record[k])).join(',') + '}';
  }
  throw new TypeError('A commitment requires plain JSON with finite numbers.');
}

export function makeCommitment(payload: unknown, salt = randomBytes(32).toString('hex')) {
  if (!/^[0-9a-f]{64}$/.test(salt)) throw new TypeError('Expected a 32-byte lowercase hexadecimal salt.');
  return { salt, digest: createHash('sha256').update(canonicalJson(['knowfive/commitment/v1', salt, payload]), 'utf8').digest('hex') };
}

export function verifyCommitment(payload: unknown, salt: string, digest: string): boolean {
  if (!/^[0-9a-f]{64}$/.test(salt) || !/^[0-9a-f]{64}$/.test(digest)) return false;
  try {
    return timingSafeEqual(Buffer.from(makeCommitment(payload, salt).digest, 'hex'), Buffer.from(digest, 'hex'));
  } catch { return false; }
}
