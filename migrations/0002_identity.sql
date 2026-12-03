CREATE TABLE identity_wallets (
  player_id TEXT PRIMARY KEY NOT NULL,
  address TEXT UNIQUE,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE identity_operations (
  op_key TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('claim','receipt')),
  owner TEXT NOT NULL,
  target TEXT NOT NULL,
  wallet TEXT,
  asset TEXT NOT NULL UNIQUE,
  signature TEXT NOT NULL UNIQUE,
  wire TEXT,
  last_valid_height INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending','confirmed','failed')),
  checked_at INTEGER NOT NULL DEFAULT 0,
  issued_at INTEGER NOT NULL
);
CREATE INDEX identity_claim_owner ON identity_operations (kind,owner);
