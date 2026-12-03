-- Latest private, normalized provider cache. No raw upstream payloads or credentials.
CREATE TABLE IF NOT EXISTS data_catalog_cache (
  slot TEXT PRIMARY KEY,
  snapshot TEXT NOT NULL,
  refresh_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS data_catalog_gate (
  slot TEXT PRIMARY KEY,
  lease_until INTEGER NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  failures INTEGER NOT NULL DEFAULT 0,
  minute INTEGER NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0
);
