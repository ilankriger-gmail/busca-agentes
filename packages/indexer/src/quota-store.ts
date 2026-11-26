import { decideQuota, monthKey, type QuotaStore } from "@busca-agentes/core";
import type { Db } from "./db.js";

export function createPostgresQuotaStore(db: Db): QuotaStore {
  return {
    async consume(siteId: string) {
      const month = monthKey();
      const site = await db.query<{ account_id: string }>(
        `SELECT account_id FROM sites WHERE id = $1`,
        [siteId],
      );
      if (!site[0]) {
        return {
          ok: false,
          reason: "exhausted",
          usedFree: 0,
          credits: 0,
          freeLimit: 0,
        };
      }
      const usage = await db.query<{ queries: number }>(
        `SELECT queries FROM usage_monthly WHERE site_id = $1 AND month = $2`,
        [siteId, month],
      );
      const account = await db.query<{ credits: number }>(
        `SELECT credits FROM accounts WHERE id = $1`,
        [site[0].account_id],
      );
      const usedFree = usage[0]?.queries ?? 0;
      const credits = account[0]?.credits ?? 0;
      const decision = decideQuota({ usedFree, credits });
      if (!decision.ok) return decision;

      if (decision.bucket === "free") {
        await db.query(
          `INSERT INTO usage_monthly (site_id, month, queries)
           VALUES ($1, $2, 1)
           ON CONFLICT (site_id, month)
           DO UPDATE SET queries = usage_monthly.queries + 1`,
          [siteId, month],
        );
      } else {
        await db.query(
          `UPDATE accounts SET credits = credits - 1 WHERE id = $1 AND credits > 0`,
          [site[0].account_id],
        );
      }
      return decision;
    },
  };
}
