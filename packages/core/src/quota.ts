import {
  FREE_QUERIES_PER_MONTH,
  type QuotaResult,
  type QuotaStore,
} from "./types.js";

export function monthKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Usage is counted, never blocked. Billing and prepaid credit were removed.
 * `credits` is ignored; the field remains so existing stores keep compiling.
 */
export function decideQuota(_input: {
  usedFree: number;
  credits: number;
  freeLimit?: number;
}): QuotaResult {
  return { ok: true, bucket: "free" };
}

export function prepaidQueriesForUsd(usd: number): number {
  return Math.round((usd / 0.75) * 1000);
}

export function usdForPrepaidQueries(queries: number): number {
  return (queries / 1000) * 0.75;
}

/**
 * In-memory quota store for tests and local single-process demos.
 * Not safe across serverless instances — production uses Postgres.
 */
export function createMemoryQuotaStore(options?: {
  freeLimit?: number;
  creditsBySite?: Record<string, number>;
}): QuotaStore & {
  snapshot(siteId: string): { usedFree: number; credits: number; month: string };
} {
  const freeLimit = options?.freeLimit ?? FREE_QUERIES_PER_MONTH;
  const used = new Map<string, number>();
  const credits = new Map<string, number>(
    Object.entries(options?.creditsBySite ?? {}),
  );
  const currentMonth = () => monthKey();

  return {
    async consume(siteId: string): Promise<QuotaResult> {
      const key = `${siteId}:${currentMonth()}`;
      const usedFree = used.get(key) ?? 0;
      const remainingCredits = credits.get(siteId) ?? 0;
      used.set(key, usedFree + 1);
      return decideQuota({
        usedFree,
        credits: remainingCredits,
        freeLimit,
      });
    },
    snapshot(siteId: string) {
      return {
        usedFree: used.get(`${siteId}:${currentMonth()}`) ?? 0,
        credits: credits.get(siteId) ?? 0,
        month: currentMonth(),
      };
    },
  };
}
