CREATE TABLE IF NOT EXISTS wallets (
  address TEXT PRIMARY KEY,
  total_qi REAL DEFAULT 0,
  epochs_mined INTEGER DEFAULT 0,
  last_epoch INTEGER,
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS token_claims (
  token_id INTEGER,
  epoch_id INTEGER,
  address TEXT,
  qi_earned REAL,
  claimed_at INTEGER,
  PRIMARY KEY (token_id, epoch_id)
);
CREATE TABLE IF NOT EXISTS snapshot_final (
  address TEXT PRIMARY KEY,
  nft_count INTEGER,
  qualified_qi REAL,
  token_allocation REAL,
  merkle_proof TEXT
);
CREATE INDEX IF NOT EXISTS idx_wallets_qi ON wallets(total_qi DESC);
CREATE INDEX IF NOT EXISTS idx_claims_addr ON token_claims(address, epoch_id DESC);
