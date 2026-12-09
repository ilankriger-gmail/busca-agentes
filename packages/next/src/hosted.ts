import type { SearchBackend } from "@busca-agentes/core";
import {
  ENTRY_PATH_HEADER,
  FORWARDED_UA_HEADER,
  SEARCH_PATH,
} from "@busca-agentes/core";

export const HOSTED_UA = "busca-agentes-next/0.2.2 (hosted)";

export function incomingHeaders(
  incoming?: Request | Headers | null,
): Headers | null {
  if (!incoming) return null;
  return incoming instanceof Headers ? incoming : incoming.headers;
}

/**
 * Headers the Next.js site sends to the hosted `/v1/search` so the API can
 * log the original caller once. Node's fetch would otherwise overwrite
 * User-Agent with `undici`.
 */
export function hostedSearchHeaders(options: {
  apiKey: string;
  incoming?: Request | Headers | null;
}): Headers {
  const src = incomingHeaders(options.incoming);
  const originalUa =
    src?.get(FORWARDED_UA_HEADER)?.trim() ||
    src?.get("user-agent")?.trim() ||
    "";
  const headers = new Headers({
    Authorization: `Bearer ${options.apiKey}`,
    Accept: "application/json",
    "User-Agent": HOSTED_UA,
    [ENTRY_PATH_HEADER]: SEARCH_PATH,
  });
  if (originalUa) {
    headers.set(FORWARDED_UA_HEADER, originalUa);
  }
  const country = src?.get("x-vercel-ip-country")?.trim();
  if (country) headers.set("x-vercel-ip-country", country);
  return headers;
}

export function createHostedSearchBackend(options: {
  apiUrl: string;
  apiKey: string;
  incoming?: Request | Headers | null;
  fetch?: typeof fetch;
}): SearchBackend {
  const apiUrl = options.apiUrl.replace(/\/$/, "");
  const doFetch = options.fetch ?? fetch;
  return {
    async search(query, { limit, threshold }) {
      const url = new URL(`${apiUrl}/v1/search`);
      url.searchParams.set("q", query);
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("threshold", String(threshold));
      url.searchParams.set("format", "json");
      const res = await doFetch(url, {
        headers: hostedSearchHeaders({
          apiKey: options.apiKey,
          incoming: options.incoming,
        }),
      });
      if (res.status === 429) {
        throw Object.assign(new Error("Too many requests. Retry shortly."), {
          status: 429,
        });
      }
      if (!res.ok) {
        throw new Error(`Hosted search failed (${res.status})`);
      }
      const json = (await res.json()) as {
        hits: Array<{
          source: string;
          url: string;
          title: string;
          content: string;
          score: number;
        }>;
      };
      return json.hits ?? [];
    },
  };
}
