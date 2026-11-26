import type { SearchHit } from "./types.js";

/**
 * Render Search for Agents results.
 *
 * Observed Cloudflare format (live `developers.cloudflare.com/.well-known/search`):
 *
 *     # Search results for: "{query}"
 *
 *     ## {source} (score: {0.000})
 *
 *     {chunk markdown}
 *
 *     ---
 *
 *     ## {source} (score: {0.000})
 *     ...
 *
 * Scores are three decimal places. The first hit is normalized to 1.000.
 * Hits are separated by a horizontal rule. There is no trailing `---` after
 * the last hit.
 */
export function formatSearchMarkdown(query: string, hits: SearchHit[]): string {
  const header = `# Search results for: ${JSON.stringify(query)}`;
  if (hits.length === 0) {
    return `${header}\n`;
  }

  const blocks = hits.map((hit) => {
    const score = Number.isFinite(hit.score) ? hit.score : 0;
    const heading = `## ${hit.source} (score: ${score.toFixed(3)})`;
    const body = hit.content.trim();
    return `${heading}\n\n${body}`;
  });

  return `${header}\n\n${blocks.join("\n\n---\n\n")}\n`;
}

export function normalizeScores(hits: SearchHit[]): SearchHit[] {
  if (hits.length === 0) return hits;
  const max = Math.max(...hits.map((h) => h.score));
  if (max <= 0) {
    return hits.map((h, i) => ({
      ...h,
      score: i === 0 ? 1 : 0,
    }));
  }
  return hits.map((h) => ({ ...h, score: h.score / max }));
}

export function parseSearchMarkdown(markdown: string): {
  query: string;
  hits: Array<{ source: string; score: number; content: string }>;
} {
  const queryMatch = markdown.match(/^# Search results for: (.*)$/m);
  if (!queryMatch) {
    throw new Error("Not a Search for Agents markdown document");
  }
  let query = queryMatch[1].trim();
  try {
    query = JSON.parse(query) as string;
  } catch {
    if (
      (query.startsWith('"') && query.endsWith('"')) ||
      (query.startsWith("'") && query.endsWith("'"))
    ) {
      query = query.slice(1, -1);
    }
  }

  const rest = markdown.slice(queryMatch.index! + queryMatch[0].length).trim();
  if (!rest) return { query, hits: [] };

  const chunks = rest.split(/\n---\n/);
  const hits = chunks
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const heading = chunk.match(
        /^## (.+) \(score: ([0-9]+(?:\.[0-9]+)?)\)$/m,
      );
      if (!heading) {
        throw new Error(`Invalid result heading in: ${chunk.slice(0, 80)}`);
      }
      const content = chunk.slice(heading[0].length).trim();
      return {
        source: heading[1],
        score: Number(heading[2]),
        content,
      };
    });

  return { query, hits };
}
