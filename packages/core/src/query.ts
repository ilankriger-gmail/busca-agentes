import { missingQueryFailure, type SearchQueryFailure } from "./errors.js";

export type ParsedQuery =
  | { ok: true; q: string; method: "GET" | "QUERY" | "HEAD" }
  | SearchQueryFailure;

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

/** q wins when present; query= and question= are fallbacks. Whitespace-only is empty. */
export function firstQueryAlias(
  getter: (name: string) => string | null,
  has?: (name: string) => boolean,
): string {
  const present = has ?? ((name: string) => getter(name) !== null);
  if (present("q")) return (getter("q") ?? "").trim();
  if (present("query")) return (getter("query") ?? "").trim();
  if (present("question")) return (getter("question") ?? "").trim();
  return "";
}

function fromSearchParams(params: URLSearchParams): string {
  return firstQueryAlias(
    (name) => params.get(name),
    (name) => params.has(name),
  );
}

function fromJsonObject(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const obj = value as Record<string, unknown>;
  return firstQueryAlias(
    (name) => {
      const v = obj[name];
      return typeof v === "string" ? v : "";
    },
    (name) => Object.prototype.hasOwnProperty.call(obj, name),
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
 * Aliases `query` and `question` are accepted as fallbacks when `q` is absent.
 * Empty or whitespace-only `q` is `missing_query` (HTTP 400).
 *
 * Decision (curl-friendly, not in the written spec): QUERY without a
 * Content-Type, and `application/x-www-form-urlencoded` bodies, are treated
 * as plain text. `curl -X QUERY --data '...'` sends urlencoded by default.
 */
export async function parseSearchQuery(request: Request): Promise<ParsedQuery> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const headerQ = request.headers.get("x-agent-search-q");

  if (method === "GET" || method === "HEAD") {
    const q = (headerQ?.trim() || fromSearchParams(url.searchParams)).trim();
    if (!q) return missingQueryFailure();
    return { ok: true, q, method: method === "HEAD" ? "HEAD" : "GET" };
  }

  if (method === "QUERY") {
    const contentType = request.headers.get("content-type");
    let q = "";
    try {
      if (isJsonContentType(contentType)) {
        const json = await request.json();
        q = fromJsonObject(json);
      } else if (isPlainText(contentType)) {
        const raw = await request.text();
        if (
          contentType &&
          contentType.toLowerCase().includes("application/x-www-form-urlencoded")
        ) {
          const params = new URLSearchParams(raw);
          q = fromSearchParams(params) || raw.trim();
        } else {
          q = raw.trim();
        }
      } else {
        return {
          ok: false,
          status: 415,
          code: "unsupported_media_type",
          message:
            "Unsupported QUERY content type. Use text/plain or application/json.",
        };
      }
    } catch {
      return missingQueryFailure();
    }
    q = q.trim();
    if (!q) return missingQueryFailure();
    return { ok: true, q, method: "QUERY" };
  }

  return {
    ok: false,
    status: 405,
    code: "method_not_allowed",
    message: "Method Not Allowed",
  };
}
