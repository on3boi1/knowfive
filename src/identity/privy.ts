import { createRemoteJWKSet, importSPKI, jwtVerify, type JWTPayload } from 'jose';
import { isSolanaAddress } from './base58.ts';

export interface PrivyEnv {
  PRIVY_APP_ID?: string;
  PRIVY_APP_CLIENT_ID?: string;
  PRIVY_VERIFICATION_KEY?: string;
}

const remoteKeys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const localKeys = new Map<string, ReturnType<typeof importSPKI>>();

async function claims(token: string, env: PrivyEnv): Promise<JWTPayload> {
  const appId = env.PRIVY_APP_ID;
  if (!appId || !/^[A-Za-z0-9_-]{8,128}$/.test(appId)) throw new Error('Privy is unavailable.');
  if (typeof token !== 'string' || !token.length || token.length > 65536) throw new Error('Invalid identity token.');
  const options = {
    algorithms: ['ES256'], audience: appId, issuer: 'privy.io', typ: 'JWT',
    requiredClaims: ['iat', 'exp', 'sub'], clockTolerance: 5
  };
  let payload: JWTPayload;
  if (env.PRIVY_VERIFICATION_KEY) {
    const pem = env.PRIVY_VERIFICATION_KEY.replace(/\\n/g, '\n');
    let key = localKeys.get(pem);
    if (!key) { key = importSPKI(pem, 'ES256'); localKeys.set(pem, key); }
    ({ payload } = await jwtVerify(token, await key, options));
  } else {
    let keys = remoteKeys.get(appId);
    if (!keys) {
      keys = createRemoteJWKSet(new URL('https://api.privy.io/v1/apps/' + appId + '/jwks.json'), {
        headers: { 'privy-app-id': appId }, cacheMaxAge: 3600000, cooldownDuration: 30000, timeoutDuration: 6500
      });
      remoteKeys.set(appId, keys);
    }
    ({ payload } = await jwtVerify(token, keys, options));
  }
  if (typeof payload.sub !== 'string' || !/^did:privy:[a-zA-Z0-9_-]{1,128}$/.test(payload.sub)
    || !Number.isSafeInteger(payload.exp) || !Number.isSafeInteger(payload.iat)
    || payload.iat! > Date.now() / 1000 + 5 || payload.iat! >= payload.exp!) {
    throw new Error('Invalid Privy claims.');
  }
  return payload;
}

export async function verifyAccessToken(token: string, env: PrivyEnv) {
  const p = await claims(token, env);
  if (typeof p.sid !== 'string' || !p.sid.length || p.sid.length > 256 || 'linked_accounts' in p) {
    throw new Error('Expected a Privy access token.');
  }
  return { did: p.sub!, sid: p.sid, expiresAt: p.exp! };
}

export async function verifyLinkedWallet(identityToken: string, expectedDid: string, env: PrivyEnv) {
  const p = await claims(identityToken, env);
  if (p.sub !== expectedDid || typeof p.linked_accounts !== 'string') throw new Error('Wallet identity could not be verified.');
  const accounts: unknown = JSON.parse(p.linked_accounts);
  if (!Array.isArray(accounts)) throw new Error('Invalid linked accounts.');
  const wallets = accounts.filter((a): a is { address: string; wallet_client_type?: string } =>
    !!a && a.type === 'wallet' && a.chain_type === 'solana' && isSolanaAddress(a.address));
  wallets.sort((a, b) => Number(b.wallet_client_type === 'privy') - Number(a.wallet_client_type === 'privy')
    || (a.address < b.address ? -1 : a.address > b.address ? 1 : 0));
  return { address: wallets[0]?.address ?? null, issuedAt: p.iat!, expiresAt: p.exp! };
}

/** Call only after resolving the account's local id from verifyAccessToken().did. */
export async function syncVerifiedWallet(env: PrivyEnv & { DB: D1Database }, userId: string, did: string, token: string) {
  const wallet = await verifyLinkedWallet(token, did, env);
  await env.DB.prepare(`INSERT INTO identity_wallets (player_id, address, issued_at, expires_at)
    VALUES (?, ?, ?, ?) ON CONFLICT(player_id) DO UPDATE SET address=excluded.address,
    issued_at=excluded.issued_at, expires_at=excluded.expires_at
    WHERE excluded.issued_at > identity_wallets.issued_at
      OR (excluded.issued_at = identity_wallets.issued_at
        AND identity_wallets.address IS NULL AND excluded.address IS NOT NULL)`).bind(userId, wallet.address, wallet.issuedAt, wallet.expiresAt).run();
  return wallet.address;
}
