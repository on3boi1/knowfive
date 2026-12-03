import type { Badge } from './achievements.ts';

interface OperationBase { key: string; owner: string; target: string }
export type OperationInput = (OperationBase & {kind:'claim'; wallet:string; badge:Badge}) | (OperationBase & {kind:'receipt'});
export type OperationState = 'pending'|'confirmed'|'failed';
export interface PreparedOperation { asset:string; signature:string; wire:string; lastValidHeight:number }
export interface OperationRow {
  op_key:string; kind:'claim'|'receipt'; owner:string; target:string; wallet:string|null; asset:string; signature:string;
  wire:string|null; last_valid_height:number; state:OperationState; checked_at:number; issued_at:number;
}
export interface ChainAccess {
  prepare(input:OperationInput):Promise<PreparedOperation>;
  inspect(row:OperationRow):Promise<'broadcastable'|'landed'|'uncertain'|'failed'|'confirmed'>;
  send(wire:string):Promise<string>;
}

export function operationView(row: Pick<OperationRow,'state'|'signature'|'asset'|'kind'> | null) {
  if (!row) return null;
  const result: {status:OperationState;signature:string;asset:string;explorer?:string;assetExplorer?:string} = {
    status:row.state, signature:row.signature, asset:row.asset
  };
  if (row.state === 'confirmed') {
    result.explorer = 'https://explorer.solana.com/tx/' + row.signature + '?cluster=devnet';
    if (row.kind === 'claim') result.assetExplorer = 'https://explorer.solana.com/address/' + row.asset + '?cluster=devnet';
  }
  return result;
}

export const readOperation = (db:D1Database,key:string) =>
  db.prepare('SELECT * FROM identity_operations WHERE op_key=?').bind(key).first<OperationRow>();

export async function advanceOperation(db:D1Database, input:OperationInput, connect:()=>Promise<ChainAccess>, now = Date.now()) {
  let row = await readOperation(db,input.key);
  if (row && (row.kind !== input.kind || row.owner !== input.owner || row.target !== input.target ||
    (input.kind === 'claim' && row.wallet !== input.wallet))) throw new Error('Operation details changed.');
  if (row?.state === 'confirmed' || (row?.state === 'pending' && now - row.checked_at < 4000)) return row;
  const chain = await connect();
  // Only a winner of the INSERT or UPDATE may publish. Concurrent callers read the same signed bytes.
  if (!row || row.state === 'failed') {
    const fresh = await chain.prepare(input);
    if (row) {
      if (fresh.asset !== row.asset) throw new Error('The established Devnet authority is required.');
      await db.prepare(`UPDATE identity_operations SET signature=?, wire=?, last_valid_height=?, state='pending', checked_at=0
        WHERE op_key=? AND state='failed' AND signature=?`)
        .bind(fresh.signature,fresh.wire,fresh.lastValidHeight,input.key,row.signature).run();
    } else {
      await db.prepare(`INSERT INTO identity_operations (op_key,kind,owner,target,wallet,asset,signature,wire,last_valid_height,state,issued_at)
        VALUES (?,?,?,?,?,?,?,?,?,'pending',?) ON CONFLICT(op_key) DO NOTHING`)
        .bind(input.key,input.kind,input.owner,input.target,input.kind === 'claim' ? input.wallet : null,
          fresh.asset,fresh.signature,fresh.wire,fresh.lastValidHeight,now).run();
    }
    row = await readOperation(db,input.key);
  }
  if (!row) throw new Error('Operation could not be reserved.');
  if (row.kind !== input.kind || row.owner !== input.owner || row.target !== input.target ||
    (input.kind === 'claim' && row.wallet !== input.wallet)) throw new Error('The reserved operation differs.');
  if (row.state !== 'pending') return row;
  const lease = await db.prepare(`UPDATE identity_operations SET checked_at=?
    WHERE op_key=? AND signature=? AND state='pending' AND checked_at <= ?`).bind(now,row.op_key,row.signature,now-4000).run();
  if (lease.meta.changes !== 1) return row;
  const status = await chain.inspect(row);
  if (status === 'confirmed' || status === 'failed') {
    await db.prepare(`UPDATE identity_operations SET state=?,wire=NULL WHERE op_key=? AND signature=? AND state='pending'`)
      .bind(status,row.op_key,row.signature).run();
    return (await readOperation(db,row.op_key))!;
  }
  if (status === 'broadcastable' && row.wire) {
    try {
      await chain.send(row.wire);
    } catch {
      // The node may have received the signed bytes. Reconcile this exact signature on the next poll.
    }
  }
  return row;
}
