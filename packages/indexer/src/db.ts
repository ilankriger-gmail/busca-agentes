export interface SqlResult<T> {
  rows: T[];
}

export interface Db {
  exec(sql: string): Promise<void>;
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
}

export function vectorLiteral(values: number[]): string {
  return `[${values.map((n) => (Number.isFinite(n) ? n.toFixed(8) : "0")).join(",")}]`;
}

export const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  admin_key_hash TEXT NOT NULL,
  admin_key_prefix TEXT NOT NULL,
  credits INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  origin TEXT NOT NULL,
  sitemap_url TEXT,
  api_key_hash TEXT NOT NULL,
  api_key_prefix TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS sites_origin_idx ON sites (origin);

CREATE TABLE IF NOT EXISTS usage_monthly (
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  queries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (site_id, month)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  usd_cents INTEGER NOT NULL,
  queries_granted INTEGER NOT NULL,
  external_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS index_jobs (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  pages INTEGER NOT NULL DEFAULT 0,
  chunks INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS chunks (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536),
  tsv tsvector,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chunks_site_idx ON chunks (site_id);
CREATE INDEX IF NOT EXISTS chunks_tsv_idx ON chunks USING GIN (tsv);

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
`;

export async function applySchema(db: Db): Promise<void> {
  const statements = SCHEMA_SQL.split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) {
    try {
      await db.exec(`${statement};`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/already exists|duplicate/i.test(message)) continue;
      if (/index/i.test(statement) && /gin|vector|ivfflat|hnsw/i.test(message)) {
        continue;
      }
      throw error;
    }
  }
}
