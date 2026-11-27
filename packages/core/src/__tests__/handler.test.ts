import { describe, expect, it } from "vitest";
import { handleSearchRequest } from "../handler.js";
import { createMemoryQuotaStore } from "../quota.js";
import { parseSearchMarkdown } from "../markdown.js";
import {
  ALLOW_METHODS,
  ACCEPT_QUERY,
  DEFAULT_DOCUMENTATION,
  MISSING_QUERY_BODY,
} from "../types.js";
import {
  MISSING_QUERY_HOW_TO_FIX,
  describedByLink,
} from "../errors.js";
import type { SearchBackend, SearchHit } from "../types.js";

const sampleHits: SearchHit[] = [
  {
    source: "produtos/cataui.md",
    url: "https://serra.example/produtos/cataui",
    title: "Catuaí Cerrado",
    content:
      "# Catuaí Cerrado\n\nCafé de origem única do Cerrado Mineiro, 86 pontos SCA, notas de chocolate e caramelo.",
    score: 1,
  },
];

function backend(hits: SearchHit[] = sampleHits): SearchBackend {
  return {
    async search(query) {
      if (!query) return [];
      return hits.filter(
        (h) =>
          h.content.toLowerCase().includes(query.toLowerCase()) ||
          h.source.includes(query.toLowerCase()) ||
          query.toLowerCase().includes("cataui") ||
          query.toLowerCase().includes("café") ||
          query.toLowerCase().includes("chocolate"),
      );
    },
  };
}

function url(path = "/.well-known/search") {
  return `https://serra.example${path}`;
}

describe("handleSearchRequest GET", () => {
  it("returns markdown for ?q=", async () => {
    const res = await handleSearchRequest(
      new Request(`${url()}?q=cataui`),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("allow")).toBe(ALLOW_METHODS);
    expect(res.headers.get("accept-query")).toBe(ACCEPT_QUERY);
    const body = await res.text();
    const parsed = parseSearchMarkdown(body);
    expect(parsed.query).toBe("cataui");
    expect(parsed.hits[0].source).toBe("produtos/cataui.md");
    expect(parsed.hits[0].score).toBe(1);
  });

  it("returns 400 markdown without q", async () => {
    const res = await handleSearchRequest(new Request(url()), {
      backend: backend(),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("link")).toBe(describedByLink());
    const body = await res.text();
    expect(Buffer.byteLength(body, "utf8")).toBeLessThan(800);
    expect(body).toContain("# missing_query");
    expect(body).toContain(MISSING_QUERY_BODY);
    expect(body).toContain(MISSING_QUERY_HOW_TO_FIX);
    expect(body).toContain("https://serra.example/.well-known/search?q=example");
    expect(body).toContain(DEFAULT_DOCUMENTATION);
  });

  it("returns 400 for empty q", async () => {
    const res = await handleSearchRequest(new Request(`${url()}?q=`), {
      backend: backend(),
    });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(MISSING_QUERY_BODY);
  });

  it("returns 400 for whitespace-only q", async () => {
    const res = await handleSearchRequest(new Request(`${url()}?q=%20%20`), {
      backend: backend(),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("link")).toBe(describedByLink());
    expect(await res.text()).toContain("# missing_query");
  });

  it("accepts query= as a fallback alias for q", async () => {
    const res = await handleSearchRequest(
      new Request(`${url()}?query=cataui`),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    expect(parseSearchMarkdown(await res.text()).query).toBe("cataui");
  });

  it("lets q win over query=", async () => {
    const res = await handleSearchRequest(
      new Request(`${url()}?q=cataui&query=ignored`),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    expect(parseSearchMarkdown(await res.text()).query).toBe("cataui");
  });

  it("returns JSON missing_query when Accept prefers application/json", async () => {
    const res = await handleSearchRequest(
      new Request(url(), { headers: { Accept: "application/json" } }),
      { backend: backend() },
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(res.headers.get("link")).toBe(describedByLink());
    const body = await res.json();
    expect(body).toEqual({
      error: {
        code: "missing_query",
        message: MISSING_QUERY_BODY,
        how_to_fix: MISSING_QUERY_HOW_TO_FIX,
        examples: [
          "https://serra.example/.well-known/search?q=example",
          "https://serra.example/.well-known/search?q=free+shipping",
        ],
        documentation: DEFAULT_DOCUMENTATION,
      },
    });
  });

  it("returns 405 for POST", async () => {
    const res = await handleSearchRequest(
      new Request(url(), { method: "POST", body: "q=hi" }),
      { backend: backend() },
    );
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe(ALLOW_METHODS);
    expect(await res.text()).toMatch(/method not allowed/i);
  });
});

describe("handleSearchRequest QUERY", () => {
  it("accepts a plain-text body", async () => {
    const res = await handleSearchRequest(
      new Request(url(), {
        method: "QUERY",
        headers: { "Content-Type": "text/plain" },
        body: "chocolate",
      }),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    const parsed = parseSearchMarkdown(await res.text());
    expect(parsed.query).toBe("chocolate");
    expect(parsed.hits).toHaveLength(1);
  });

  it("accepts a JSON body with q", async () => {
    const res = await handleSearchRequest(
      new Request(url(), {
        method: "QUERY",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: "cataui" }),
      }),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    const parsed = parseSearchMarkdown(await res.text());
    expect(parsed.query).toBe("cataui");
  });

  it("accepts urlencoded bodies (curl --data default)", async () => {
    const res = await handleSearchRequest(
      new Request(url(), {
        method: "QUERY",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "chocolate e caramelo",
      }),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    expect(parseSearchMarkdown(await res.text()).query).toBe(
      "chocolate e caramelo",
    );
  });

  it("returns 400 markdown for an empty QUERY body", async () => {
    const res = await handleSearchRequest(
      new Request(url(), {
        method: "QUERY",
        headers: { "Content-Type": "text/plain" },
        body: "",
      }),
      { backend: backend() },
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(await res.text()).toContain(MISSING_QUERY_BODY);
  });

  it("accepts JSON QUERY {query:} when q is absent", async () => {
    const res = await handleSearchRequest(
      new Request(url(), {
        method: "QUERY",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "cataui" }),
      }),
      { backend: backend() },
    );
    expect(res.status).toBe(200);
    expect(parseSearchMarkdown(await res.text()).query).toBe("cataui");
  });
});

describe("quota counter", () => {
  it("serves the free allowance then returns 429", async () => {
    const quota = createMemoryQuotaStore({ freeLimit: 2 });
    const options = {
      backend: backend(),
      quota,
      siteId: "site_1",
    };

    const first = await handleSearchRequest(
      new Request(`${url()}?q=cataui`),
      options,
    );
    const second = await handleSearchRequest(
      new Request(`${url()}?q=cataui`),
      options,
    );
    const third = await handleSearchRequest(
      new Request(`${url()}?q=cataui`),
      options,
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(await third.text()).toMatch(/quota exceeded/i);
    expect(quota.snapshot("site_1").usedFree).toBe(2);
  });

  it("consumes prepaid credit after the free allowance", async () => {
    const quota = createMemoryQuotaStore({
      freeLimit: 1,
      creditsBySite: { site_1: 1 },
    });
    const options = { backend: backend(), quota, siteId: "site_1" };

    expect(
      (await handleSearchRequest(new Request(`${url()}?q=cataui`), options))
        .status,
    ).toBe(200);
    expect(quota.snapshot("site_1")).toMatchObject({
      usedFree: 1,
      credits: 1,
    });

    expect(
      (await handleSearchRequest(new Request(`${url()}?q=cataui`), options))
        .status,
    ).toBe(200);
    expect(quota.snapshot("site_1").credits).toBe(0);

    expect(
      (await handleSearchRequest(new Request(`${url()}?q=cataui`), options))
        .status,
    ).toBe(429);
  });
});
