CREATE TABLE IF NOT EXISTS sub_accounts (
  id SERIAL PRIMARY KEY,
  sub_account_id NUMERIC(20,0) NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT '',
  muxed_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_credits (
  id SERIAL PRIMARY KEY,
  network_passphrase TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  op_index INT NOT NULL DEFAULT 0,
  event_index INT NOT NULL DEFAULT 0,
  ledger INT NOT NULL,
  amount NUMERIC(39,0) NOT NULL,
  sub_account_id NUMERIC(20,0),
  bucket_type TEXT NOT NULL CHECK (bucket_type IN ('CUSTOMER', 'SUSPENSE_UNMUXED', 'SUSPENSE_UNKNOWN_ID')),
  horizon_effect_id TEXT,
  contract_muxed TEXT,
  contract_muxed_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(network_passphrase, tx_hash, op_index, event_index)
);

CREATE TABLE IF NOT EXISTS ledger_outflows (
  payout_id_hex TEXT PRIMARY KEY,
  tx_hash TEXT NOT NULL,
  ledger INT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('Payout', 'Sweep')),
  asset TEXT NOT NULL,
  operator TEXT NOT NULL,
  destination TEXT NOT NULL,
  amount NUMERIC(39,0) NOT NULL,
  sub_account_id NUMERIC(20,0) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reconciliation_runs (
  id SERIAL PRIMARY KEY,
  on_chain_balance NUMERIC(39,0) NOT NULL,
  customer_credits NUMERIC(39,0) NOT NULL,
  suspense_total NUMERIC(39,0) NOT NULL,
  confirmed_outflows NUMERIC(39,0) NOT NULL,
  delta NUMERIC(39,0) NOT NULL,
  healthy BOOLEAN NOT NULL,
  run_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS indexer_checkpoints (
  id TEXT PRIMARY KEY DEFAULT 'default',
  last_ledger_seq INT NOT NULL DEFAULT 0,
  last_cursor TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credits_sub_account ON ledger_credits (sub_account_id);
CREATE INDEX IF NOT EXISTS idx_credits_bucket ON ledger_credits (bucket_type);
CREATE INDEX IF NOT EXISTS idx_credits_ledger ON ledger_credits (ledger);
CREATE INDEX IF NOT EXISTS idx_outflows_ledger ON ledger_outflows (ledger);
