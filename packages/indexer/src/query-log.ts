import { randomUUID } from "node:crypto";
import type { ClientKind } from "@busca-agentes/core";
import type { Db } from "./db.js";

export interface QueryLogRow {
  siteId?: string | null;
  path: string;
  method: string;
  status: number;
  userAgent?: string | null;
  clientKind: ClientKind;
  agentIdentity?: string | null;
  country?: string | null;
  latencyMs?: number | null;
  ipHash?: string | null;
}

const UA_MAX = 512;

export async function insertQueryLog(
  db: Db,
  row: QueryLogRow,
): Promise<void> {
  const id = `ql_${randomUUID()}`;
  const ua = row.userAgent ? row.userAgent.slice(0, UA_MAX) : null;
  await db.query(
    `INSERT INTO query_log
       (id, site_id, ts, path, method, status, user_agent, client_kind,
        agent_identity, country, latency_ms, ip_hash)
     VALUES ($1, $2, NOW(), $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      id,
      row.siteId ?? null,
      row.path,
      row.method,
      row.status,
      ua,
      row.clientKind,
      row.agentIdentity ?? null,
      row.country ?? null,
      row.latencyMs ?? null,
      row.ipHash ?? null,
    ],
  );
}

export interface QueryStats {
  from: string;
  to: string;
  total: number;
  byClientKind: Array<{ clientKind: string; count: number }>;
  byAgentIdentity: Array<{ agentIdentity: string | null; count: number }>;
  byDay: Array<{ day: string; count: number }>;
}

export async function queryStats(
  db: Db,
  options: { from: Date; to: Date; siteIds?: string[] },
): Promise<QueryStats> {
  const from = options.from.toISOString();
  const to = options.to.toISOString();
  if (options.siteIds && options.siteIds.length === 0) {
    return {
      from,
      to,
      total: 0,
      byClientKind: [],
      byAgentIdentity: [],
      byDay: [],
    };
  }
  const siteIds = options.siteIds ?? null;
  const sitePlaceholders =
    siteIds && siteIds.length > 0
      ? siteIds.map((_, i) => `$${i + 3}`).join(", ")
      : "";
  const siteClause = sitePlaceholders
    ? `AND site_id IN (${sitePlaceholders})`
    : "";
  const params: unknown[] = siteIds?.length
    ? [from, to, ...siteIds]
    : [from, to];

  const kinds = await db.query<{ client_kind: string; count: string }>(
    `SELECT client_kind, COUNT(*)::text AS count
       FROM query_log
      WHERE ts >= $1 AND ts < $2 ${siteClause}
      GROUP BY client_kind
      ORDER BY count DESC`,
    params,
  );
  const identities = await db.query<{
    agent_identity: string | null;
    count: string;
  }>(
    `SELECT agent_identity, COUNT(*)::text AS count
       FROM query_log
      WHERE ts >= $1 AND ts < $2 ${siteClause}
      GROUP BY agent_identity
      ORDER BY count DESC
      LIMIT 100`,
    params,
  );
  const days = await db.query<{ day: string; count: string }>(
    `SELECT (date_trunc('day', ts AT TIME ZONE 'UTC'))::date::text AS day,
            COUNT(*)::text AS count
       FROM query_log
      WHERE ts >= $1 AND ts < $2 ${siteClause}
      GROUP BY 1
      ORDER BY 1`,
    params,
  );
  const total = kinds.reduce((sum, row) => sum + Number(row.count), 0);
  return {
    from,
    to,
    total,
    byClientKind: kinds.map((row) => ({
      clientKind: row.client_kind,
      count: Number(row.count),
    })),
    byAgentIdentity: identities.map((row) => ({
      agentIdentity: row.agent_identity,
      count: Number(row.count),
    })),
    byDay: days.map((row) => ({
      day: row.day,
      count: Number(row.count),
    })),
  };
}
