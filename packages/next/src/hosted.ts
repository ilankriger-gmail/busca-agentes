import type { SearchBackend } from "@busca-agentes/core";

export function createHostedSearchBackend(options: {
  apiUrl: string;
  apiKey: string;
}): SearchBackend {
  const apiUrl = options.apiUrl.replace(/\/$/, "");
  return {
    async search(query, { limit, threshold }) {
      const url = new URL(`${apiUrl}/v1/search`);
      url.searchParams.set("q", query);
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("threshold", String(threshold));
      url.searchParams.set("format", "json");
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          Accept: "application/json",
        },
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
