export async function urlsFromSitemap(
  sitemapUrl: string,
  options?: { fetch?: typeof fetch; maxUrls?: number },
): Promise<string[]> {
  const doFetch = options?.fetch ?? fetch;
  const maxUrls = options?.maxUrls ?? 500;
  const seen = new Set<string>();
  const queue = [sitemapUrl];

  while (queue.length > 0 && seen.size < maxUrls) {
    const current = queue.shift()!;
    const res = await doFetch(current, {
      headers: { "User-Agent": "BuscaParaAgentes/0.1 (+https://www.npmjs.com/package/busca-agentes)" },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch sitemap ${current}: ${res.status}`);
    }
    const xml = await res.text();
    if (/<sitemapindex/i.test(xml)) {
      const nested = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) =>
        decodeXml(m[1].trim()),
      );
      queue.push(...nested);
      continue;
    }
    const locs = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) =>
      decodeXml(m[1].trim()),
    );
    for (const loc of locs) {
      if (seen.size >= maxUrls) break;
      if (loc.endsWith(".xml") && /sitemap/i.test(loc)) {
        queue.push(loc);
        continue;
      }
      seen.add(loc);
    }
  }

  return [...seen];
}

function decodeXml(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}
