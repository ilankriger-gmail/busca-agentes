import { describe, expect, it } from "vitest";
import { extractPage } from "../extract.js";
import { chunkText, sourcePath } from "../chunk.js";
import { urlsFromSitemap } from "../sitemap.js";
import { createHashEmbedder } from "../embed.js";
import { createPgliteDb } from "../pglite.js";
import { indexSite } from "../index-site.js";
import { createHybridSearchBackend } from "../search.js";
import { insertQueryLog, queryStats } from "../query-log.js";
import { handleSearchRequest, parseSearchMarkdown } from "@busca-agentes/core";

const HOME_HTML = `<!doctype html><html><head>
<title>Serra Verde Café</title>
<meta name="description" content="Café especial do Cerrado Mineiro.">
</head><body>
<header><nav>Home</nav></header>
<main>
<h1>Serra Verde Café</h1>
<p>Torramos micro-lotes de café especial no Cerrado Mineiro. O Catuaí Cerrado tem 86 pontos SCA e notas de chocolate e caramelo.</p>
</main>
<footer>ignore me</footer>
</body></html>`;

const PRODUCT_HTML = `<!doctype html><html><head><title>Catuaí Cerrado</title></head>
<body><main>
<h1>Catuaí Cerrado</h1>
<p>Lote 2026 do Cerrado Mineiro. Processo natural, 86 pontos SCA. Notas de chocolate ao leite, caramelo queimado e noz pecã. Frete grátis acima de R$ 180.</p>
<p>Moagem: grão, espresso ou filtro. Validade: 12 meses a partir da torra.</p>
</main></body></html>`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://serra.example/</loc></url>
  <url><loc>https://serra.example/produtos/cataui</loc></url>
</urlset>`;

const pages: Record<string, string> = {
  "https://serra.example/sitemap.xml": SITEMAP,
  "https://serra.example/": HOME_HTML,
  "https://serra.example/produtos/cataui": PRODUCT_HTML,
};

const mockFetch: typeof fetch = async (input) => {
  const url = String(input);
  const body = pages[url];
  if (!body) return new Response("not found", { status: 404 });
  const type = url.endsWith(".xml") ? "application/xml" : "text/html";
  return new Response(body, { headers: { "content-type": type } });
};

describe("extractPage", () => {
  it("drops nav/footer and keeps main text", () => {
    const page = extractPage("https://serra.example/", HOME_HTML);
    expect(page.title).toBe("Serra Verde Café");
    expect(page.markdown).toContain("Catuaí Cerrado");
    expect(page.markdown).not.toContain("ignore me");
  });
});

describe("chunkText", () => {
  it("splits long text with overlap", () => {
    const text = Array.from({ length: 80 }, (_, i) => `Parágrafo ${i}. ${"café ".repeat(40)}`).join("\n\n");
    const chunks = chunkText(text, { tokens: 64, overlapRatio: 0.1 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].index).toBe(0);
  });

  it("builds Cloudflare-like source paths", () => {
    expect(sourcePath("https://serra.example/produtos/cataui", 0)).toBe(
      "produtos/cataui.md",
    );
    expect(sourcePath("https://serra.example/produtos/cataui", 1)).toBe(
      "produtos/cataui.chunk-2.md",
    );
  });
});

describe("urlsFromSitemap", () => {
  it("reads loc entries", async () => {
    const urls = await urlsFromSitemap("https://serra.example/sitemap.xml", {
      fetch: mockFetch,
    });
    expect(urls).toEqual([
      "https://serra.example/",
      "https://serra.example/produtos/cataui",
    ]);
  });
});

describe("index + hybrid search (PGlite)", () => {
  it("indexes mocked pages and answers GET/QUERY from Postgres", async () => {
    const handle = await createPgliteDb();
    try {
      await handle.db.query(
        `INSERT INTO accounts (id, email, admin_key_hash, admin_key_prefix)
         VALUES ('acc_1', 'demo@serra.example', 'x', 'ba_admin_')`,
      );
      await handle.db.query(
        `INSERT INTO sites (id, account_id, origin, api_key_hash, api_key_prefix)
         VALUES ('site_1', 'acc_1', 'https://serra.example', 'y', 'ba_live_')`,
      );

      const result = await indexSite({
        db: handle.db,
        siteId: "site_1",
        origin: "https://serra.example",
        embedder: createHashEmbedder(),
        fetch: mockFetch,
      });
      expect(result.pages).toBe(2);
      expect(result.chunks).toBeGreaterThan(0);

      const backend = createHybridSearchBackend({
        db: handle.db,
        siteId: "site_1",
        embedder: createHashEmbedder(),
      });

      const get = await handleSearchRequest(
        new Request("https://serra.example/.well-known/search?q=Catua%C3%AD+Cerrado"),
        { backend },
      );
      expect(get.status).toBe(200);
      const parsedGet = parseSearchMarkdown(await get.text());
      expect(parsedGet.query).toBe("Catuaí Cerrado");
      expect(parsedGet.hits.length).toBeGreaterThan(0);
      expect(parsedGet.hits[0].content.toLowerCase()).toMatch(/catua/);

      const query = await handleSearchRequest(
        new Request("https://serra.example/.well-known/search", {
          method: "QUERY",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q: "chocolate e caramelo" }),
        }),
        { backend },
      );
      expect(query.status).toBe(200);
      const parsedQuery = parseSearchMarkdown(await query.text());
      expect(parsedQuery.hits.length).toBeGreaterThan(0);
      expect(parsedQuery.hits[0].score).toBeGreaterThan(0);
      expect(parsedQuery.hits[0].source).toMatch(/\.md$/);
    } finally {
      await handle.close();
    }
  });
});

describe("query_log", () => {
  it("creates the table additively and aggregates stats", async () => {
    const handle = await createPgliteDb();
    try {
      await handle.db.query(
        `INSERT INTO accounts (id, email, admin_key_hash, admin_key_prefix)
         VALUES ('acc_1', 'demo@serra.example', 'x', 'ba_admin_')`,
      );
      await handle.db.query(
        `INSERT INTO sites (id, account_id, origin, api_key_hash, api_key_prefix)
         VALUES ('site_1', 'acc_1', 'https://serra.example', 'y', 'ba_live_')`,
      );
      await insertQueryLog(handle.db, {
        siteId: "site_1",
        path: "/.well-known/search",
        method: "GET",
        status: 200,
        userAgent: "Claude-User/1.0",
        clientKind: "agent",
        agentIdentity: "https://issuer.example agent/1",
        country: "BR",
        latencyMs: 12,
        ipHash: "abcd",
      });
      await insertQueryLog(handle.db, {
        siteId: "site_1",
        path: "/v1/search",
        method: "GET",
        status: 200,
        userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)",
        clientKind: "crawler",
        latencyMs: 9,
      });
      const from = new Date(Date.now() - 60_000);
      const to = new Date(Date.now() + 60_000);
      const stats = await queryStats(handle.db, {
        from,
        to,
        siteIds: ["site_1"],
      });
      expect(stats.total).toBe(2);
      expect(stats.byClientKind).toEqual(
        expect.arrayContaining([
          { clientKind: "agent", count: 1 },
          { clientKind: "crawler", count: 1 },
        ]),
      );
      expect(
        stats.byAgentIdentity.some(
          (row) =>
            row.agentIdentity === "https://issuer.example agent/1" &&
            row.count === 1,
        ),
      ).toBe(true);
      expect(stats.byDay.length).toBeGreaterThanOrEqual(1);
      const empty = await queryStats(handle.db, {
        from,
        to,
        siteIds: [],
      });
      expect(empty.total).toBe(0);
    } finally {
      await handle.close();
    }
  });
});
