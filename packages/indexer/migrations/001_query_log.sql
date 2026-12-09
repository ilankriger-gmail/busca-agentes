-- Additive migration. Does not DROP or ALTER existing tables or rows.
-- Safe to run more than once (IF NOT EXISTS).
-- Applied automatically by applySchema() on PGlite/Neon connect; this file
-- is the copy-pasteable Neon SQL editor version.

CREATE TABLE IF NOT EXISTS query_log (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id) ON DELETE SET NULL,
  ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  path TEXT NOT NULL,
  method TEXT NOT NULL,
  status INTEGER NOT NULL,
  user_agent TEXT,
  client_kind TEXT NOT NULL,
  agent_identity TEXT,
  country TEXT,
  latency_ms INTEGER,
  ip_hash TEXT
);

CREATE INDEX IF NOT EXISTS query_log_ts_idx ON query_log (ts DESC);
CREATE INDEX IF NOT EXISTS query_log_kind_ts_idx ON query_log (client_kind, ts DESC);
CREATE INDEX IF NOT EXISTS query_log_identity_idx ON query_log (agent_identity, ts DESC);

CREATE TABLE IF NOT EXISTS wag_access_tokens (
  token_hash TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  agent_identity TEXT NOT NULL,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  jti TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS wag_access_tokens_exp_idx ON wag_access_tokens (expires_at);

CREATE TABLE IF NOT EXISTS wag_jti (
  issuer TEXT NOT NULL,
  jti TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (issuer, jti)
);
