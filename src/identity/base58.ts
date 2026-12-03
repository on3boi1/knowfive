const digits = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function toBase58(bytes: Uint8Array): string {
  let number = 0n;
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  for (const byte of bytes) number = (number << 8n) + BigInt(byte);
  let encoded = '';
  while (number > 0n) {
    encoded = digits[Number(number % 58n)] + encoded;
    number /= 58n;
  }
  return '1'.repeat(zeros) + encoded;
}

export function isSolanaAddress(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) return false;
  let n = 0n;
  let zeros = 0;
  while (zeros < value.length && value[zeros] === '1') zeros++;
  for (const character of value) n = n * 58n + BigInt(digits.indexOf(character));
  return zeros + (n === 0n ? 0 : Math.ceil(n.toString(2).length / 8)) === 32;
}
