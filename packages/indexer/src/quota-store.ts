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
        return decideQuota({ usedFree: 0, credits: 0 });
      }
      await db.query(
        `INSERT INTO usage_monthly (site_id, month, queries)
         VALUES ($1, $2, 1)
         ON CONFLICT (site_id, month)
         DO UPDATE SET queries = usage_monthly.queries + 1`,
        [siteId, month],
      );
      return decideQuota({ usedFree: 0, credits: 0 });
    },
  };
}
