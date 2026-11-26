import { randomUUID } from "node:crypto";
import type { Db } from "./db.js";
import { vectorLiteral } from "./db.js";
import { chunkText, sourcePath } from "./chunk.js";
import type { Embedder } from "./embed.js";
import { extractPage } from "./extract.js";
import { urlsFromSitemap } from "./sitemap.js";

export interface IndexResult {
  jobId: string;
  pages: number;
  chunks: number;
  urls: string[];
}

export async function indexSite(options: {
  db: Db;
  siteId: string;
  origin: string;
  sitemapUrl?: string;
  embedder: Embedder;
  fetch?: typeof fetch;
  maxPages?: number;
  extraPages?: Array<{ url: string; html: string }>;
}): Promise<IndexResult> {
  const doFetch = options.fetch ?? fetch;
  const jobId = randomUUID();
  await options.db.query(
    `INSERT INTO index_jobs (id, site_id, status) VALUES ($1, $2, 'running')`,
    [jobId, options.siteId],
  );

  try {
    const sitemapUrl =
      options.sitemapUrl ?? new URL("/sitemap.xml", options.origin).toString();
    let urls: string[] = [];
    try {
      urls = await urlsFromSitemap(sitemapUrl, {
        fetch: doFetch,
        maxUrls: options.maxPages ?? 200,
      });
    } catch {
      urls = [];
    }

    const extra = options.extraPages ?? [];
    const extraUrls = extra.map((p) => p.url);
    const allUrls = [...new Set([...urls, ...extraUrls])].slice(
      0,
      options.maxPages ?? 200,
    );

    await options.db.query(`DELETE FROM chunks WHERE site_id = $1`, [
      options.siteId,
    ]);

    let chunkCount = 0;
    const htmlByUrl = new Map(extra.map((p) => [p.url, p.html]));

    for (const pageUrl of allUrls) {
      let html = htmlByUrl.get(pageUrl);
      if (!html) {
        const res = await doFetch(pageUrl, {
          headers: {
            "User-Agent":
              "BuscaParaAgentes/0.1 (+https://www.npmjs.com/package/busca-agentes)",
            Accept: "text/html,application/xhtml+xml",
          },
        });
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type") ?? "";
        if (contentType && !contentType.includes("html") && !contentType.includes("xml") && !contentType.includes("text")) {
          continue;
        }
        html = await res.text();
      }
      const page = extractPage(pageUrl, html);
      const pieces = chunkText(page.markdown);
      const embeddings = await options.embedder.embed(
        pieces.map((p) => p.content),
      );

      for (let i = 0; i < pieces.length; i++) {
        const id = randomUUID();
        const source = sourcePath(pageUrl, pieces[i].index);
        const embedding = vectorLiteral(embeddings[i]);
        await options.db.query(
          `INSERT INTO chunks (id, site_id, url, source, title, content, embedding, tsv)
           VALUES ($1, $2, $3, $4, $5, $6, $7::vector, to_tsvector('simple', $5 || ' ' || $6))`,
          [
            id,
            options.siteId,
            pageUrl,
            source,
            page.title,
            pieces[i].content,
            embedding,
          ],
        );
        chunkCount += 1;
      }
    }

    await options.db.query(
      `UPDATE index_jobs
          SET status = 'done', pages = $2, chunks = $3, finished_at = NOW()
        WHERE id = $1`,
      [jobId, allUrls.length, chunkCount],
    );

    return { jobId, pages: allUrls.length, chunks: chunkCount, urls: allUrls };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await options.db.query(
      `UPDATE index_jobs SET status = 'error', error = $2, finished_at = NOW() WHERE id = $1`,
      [jobId, message],
    );
    throw error;
  }
}
