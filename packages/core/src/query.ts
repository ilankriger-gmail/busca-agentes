import { MISSING_QUERY_BODY } from "./types.js";

export type ParsedQuery =
  | { ok: true; q: string; method: "GET" | "QUERY" | "HEAD" }
  | { ok: false; status: number; body: string; contentType: string };

function isJsonContentType(value: string | null): boolean {
  if (!value) return false;
  return value.toLowerCase().includes("application/json");
}

function isPlainText(value: string | null): boolean {
  if (!value) return true;
  const v = value.toLowerCase();
  return (
    v.includes("text/plain") ||
    v.includes("text/markdown") ||
    v.includes("application/x-www-form-urlencoded")
  );
}

/**
 * Extract the search text from a GET, HEAD, or QUERY request.
 *
 * Spec (Cloudflare docs + live endpoint):
 * - GET/HEAD: `?q=`
 * - QUERY + `text/plain`: raw UTF-8 body
 * - QUERY + `application/json`: `{ "q": "..." }`
 *
 * Decision (curl-friendly, not in the written spec): QUERY without a
 * Content-Type, and `application/x-www-form-urlencoded` bodies, are treated
 * as plain text. `curl -X QUERY --data '...'` sends urlencoded by default.
 * Empty or missing `q` returns HTTP 400 with body `Missing query parameter: ?q=`.
 */
export async function parseSearchQuery(request: Request): Promise<ParsedQuery> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const headerQ = request.headers.get("x-agent-search-q");

  if (method === "GET" || method === "HEAD") {
    const q = (headerQ ?? url.searchParams.get("q") ?? "").trim();
    if (!q) {
      return {
        ok: false,
        status: 400,
        body: MISSING_QUERY_BODY,
        contentType: "text/plain; charset=utf-8",
      };
    }
    return { ok: true, q, method: method === "HEAD" ? "HEAD" : "GET" };
  }

  if (method === "QUERY") {
    const contentType = request.headers.get("content-type");
    let q = "";
    try {
      if (isJsonContentType(contentType)) {
        const json = (await request.json()) as { q?: unknown };
        q = typeof json?.q === "string" ? json.q : "";
      } else if (isPlainText(contentType)) {
        const raw = await request.text();
        if (
          contentType &&
          contentType.toLowerCase().includes("application/x-www-form-urlencoded")
        ) {
          const params = new URLSearchParams(raw);
          q = (params.get("q") ?? raw).trim();
        } else {
          q = raw.trim();
        }
      } else {
        return {
          ok: false,
          status: 415,
          body: "Unsupported QUERY content type. Use text/plain or application/json.",
          contentType: "text/plain; charset=utf-8",
        };
      }
    } catch {
      return {
        ok: false,
        status: 400,
        body: MISSING_QUERY_BODY,
        contentType: "text/plain; charset=utf-8",
      };
    }
    q = q.trim();
    if (!q) {
      return {
        ok: false,
        status: 400,
        body: MISSING_QUERY_BODY,
        contentType: "text/plain; charset=utf-8",
      };
    }
    return { ok: true, q, method: "QUERY" };
  }

  return {
    ok: false,
    status: 405,
    body: "Method Not Allowed",
    contentType: "text/plain; charset=utf-8",
  };
}
