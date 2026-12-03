import { createHmac } from 'node:crypto';
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction
} from '@solana/web3.js';
import {
  AuthorityType, createAssociatedTokenAccountIdempotentInstruction, createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction, createInitializeNonTransferableMintInstruction, createMintToCheckedInstruction,
  createSetAuthorityInstruction, ExtensionType, getAssociatedTokenAddressSync, getMintLen, LENGTH_SIZE,
  TOKEN_2022_PROGRAM_ID, TYPE_SIZE
} from '@solana/spl-token';
import { createInitializeInstruction, createUpdateAuthorityInstruction, pack } from '@solana/spl-token-metadata';
import { toBase58 } from './base58.ts';
import type { OperationInput, ChainAccess, PreparedOperation, OperationRow } from './operations.ts';

export const DEVNET_GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
export const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
export const memoFor = (digest: string) => 'KNOWFIVE:v1:result:' + digest;

export interface ChainEnv {
  SOLANA_DEVNET_RPC?: string; SOLANA_DEVNET_SIGNER?: string;
  SOLANA_ENABLE_DEVNET_RECEIPTS?: string; SOLANA_ENABLE_DEVNET_CLAIMS?: string;
  PUBLIC_ORIGIN?: string;
}

export function devnetUrl(env: ChainEnv) {
  const url = new URL(env.SOLANA_DEVNET_RPC || 'https://api.devnet.solana.com');
  if (url.protocol !== 'https:') throw new Error('Devnet requires an HTTPS RPC endpoint.');
  return url.href;
}

export function configuredOrigin(env: ChainEnv) {
  const origin = env.PUBLIC_ORIGIN || 'https://knowfive.pages.dev';
  if (!/^https:\/\/(knowfive|playknowfive|knowfivegame)\.pages\.dev$/.test(origin)) throw new Error('Set the production Pages origin.');
  return origin;
}

type RpcForPreparation = Pick<Connection,'getLatestBlockhash'|'getMinimumBalanceForRentExemption'>;

/** Prepare without publishing. The operation's mint/receipt address persists across blockhash changes. */
export async function prepareDevnetOperation(rpc: RpcForPreparation, sponsor: Keypair, input: OperationInput, origin: string): Promise<PreparedOperation> {
  const derived = createHmac('sha256', sponsor.secretKey.subarray(0, 32)).update('knowfive/devnet/op/v1\0' + input.key).digest();
  const { blockhash, lastValidBlockHeight } = await rpc.getLatestBlockhash('finalized');
  const payer = sponsor.publicKey;
  const tx = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight });
  let asset: PublicKey;
  let extraSigner: Keypair | undefined;
  if (input.kind === 'claim') {
    extraSigner = Keypair.fromSeed(derived);
    asset = extraSigner.publicKey;
    const recipient = new PublicKey(input.wallet);
    const program = TOKEN_2022_PROGRAM_ID;
    const ata = getAssociatedTokenAddressSync(asset, recipient, false, program);
    const name = input.badge.name;
    const symbol = 'KNOW5';
    const uri = origin + '/api/identity/metadata/' + input.badge.id + '.json';
    const baseLength = getMintLen([ExtensionType.NonTransferable, ExtensionType.MetadataPointer]);
    const metadataLength = TYPE_SIZE + LENGTH_SIZE + pack({ mint: asset, name, symbol, uri, additionalMetadata: [], updateAuthority: payer }).length;
    const lamports = await rpc.getMinimumBalanceForRentExemption(baseLength + metadataLength, 'finalized');
    tx.add(
      SystemProgram.createAccount({ fromPubkey: payer, newAccountPubkey: asset, lamports, space: baseLength, programId: program }),
      createInitializeNonTransferableMintInstruction(asset, program),
      createInitializeMetadataPointerInstruction(asset, null, asset, program),
      createInitializeMint2Instruction(asset, 0, payer, null, program),
      createInitializeInstruction({ programId: program, metadata: asset, updateAuthority: payer, mint: asset, mintAuthority: payer, name, symbol, uri }),
      createAssociatedTokenAccountIdempotentInstruction(payer, ata, recipient, asset, program),
      createMintToCheckedInstruction(asset, ata, payer, 1n, 0, [], program),
      createSetAuthorityInstruction(asset, payer, AuthorityType.MintTokens, null, [], program),
      createUpdateAuthorityInstruction({ programId: program, metadata: asset, oldAuthority: payer, newAuthority: null })
    );
  } else {
    if (!/^[0-9a-f]{64}$/.test(input.target)) throw new Error('Invalid result digest.');
    const seed = derived.toString('hex').slice(0,32);
    asset = await PublicKey.createWithSeed(payer, seed, SystemProgram.programId);
    const lamports = await rpc.getMinimumBalanceForRentExemption(0, 'finalized');
    tx.add(
      SystemProgram.createAccountWithSeed({ fromPubkey: payer, basePubkey: payer, seed, newAccountPubkey: asset, lamports, space: 0, programId: SystemProgram.programId }),
      new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{pubkey:payer,isSigner:true,isWritable:false}], data: Buffer.from(memoFor(input.target),'utf8') })
    );
  }
  tx.sign(sponsor, ...(extraSigner ? [extraSigner] : []));
  return { asset: asset.toBase58(), signature: toBase58(tx.signature!), wire: tx.serialize().toString('base64'), lastValidHeight: lastValidBlockHeight };
}

export async function openDevnet(env: ChainEnv): Promise<ChainAccess> {
  const rpc = new Connection(devnetUrl(env), {
    commitment: 'finalized', disableRetryOnRateLimit: true,
    fetch: (url, options) => fetch(url, {...options, signal: AbortSignal.timeout(10000)})
  });
  if (await rpc.getGenesisHash() !== DEVNET_GENESIS) throw new Error('Devnet genesis mismatch.');
  const raw = env.SOLANA_DEVNET_SIGNER;
  if (typeof raw !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(raw)) throw new Error('Configure the dedicated Devnet sponsor.');
  const sponsor = Keypair.fromSecretKey(Buffer.from(raw, 'base64'));
  return {
    prepare: input => prepareDevnetOperation(rpc, sponsor, input, configuredOrigin(env)),
    async inspect(row: OperationRow) {
      const { value } = await rpc.getSignatureStatuses([row.signature], { searchTransactionHistory: true });
      const status = value[0];
      if (status?.confirmationStatus === 'finalized') return status.err ? 'failed' : 'confirmed';
      if (status) return 'landed';
      if (await rpc.getBlockHeight('finalized') <= row.last_valid_height) return 'broadcastable';
      // If the RPC lost historical status while the unique account exists, never replace the transaction.
      return await rpc.getAccountInfo(new PublicKey(row.asset), 'finalized') ? 'uncertain' : 'failed';
    },
    async send(wire) {
      return rpc.sendRawTransaction(Buffer.from(wire, 'base64'), { skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 2 });
    }
  };
}
