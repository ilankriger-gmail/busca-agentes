import { describe, expect, it } from "vitest";
import {
  decideQuota,
  monthKey,
  prepaidQueriesForUsd,
  usdForPrepaidQueries,
} from "../quota.js";

describe("decideQuota", () => {
  it("never blocks, including after the old 1000-query mark", () => {
    expect(decideQuota({ usedFree: 0, credits: 0 })).toEqual({
      ok: true,
      bucket: "free",
    });
    expect(decideQuota({ usedFree: 1000, credits: 0 })).toEqual({
      ok: true,
      bucket: "free",
    });
    expect(decideQuota({ usedFree: 50_000, credits: 0 })).toEqual({
      ok: true,
      bucket: "free",
    });
  });
});

describe("pricing", () => {
  it("maps US$ 0.75 to 1000 queries", () => {
    expect(prepaidQueriesForUsd(0.75)).toBe(1000);
    expect(usdForPrepaidQueries(1000)).toBe(0.75);
    expect(prepaidQueriesForUsd(1.5)).toBe(2000);
  });
});

describe("monthKey", () => {
  it("is UTC YYYY-MM", () => {
    expect(monthKey(new Date("2026-11-26T00:00:00Z"))).toBe("2026-11");
  });
});
