import {
  reciprocalRankFusion,
  type SearchBackend,
  type SearchHit,
} from "@busca-agentes/core";
import type { Db } from "./db.js";
import { vectorLiteral } from "./db.js";
import type { Embedder } from "./embed.js";

interface ChunkRow {
  source: string;
  url: string;
  title: string;
  content: string;
  rank?: number;
  distance?: number;
}

export function createHybridSearchBackend(options: {
  db: Db;
  siteId: string;
  embedder: Embedder;
}): SearchBackend {
  return {
    async search(query, { limit, threshold }) {
      const [vector] = await options.embedder.embed([query]);
      const vec = vectorLiteral(vector);

      const lexical = await options.db.query<ChunkRow>(
        `SELECT source, url, title, content,
                ts_rank_cd(tsv, plainto_tsquery('simple', $1)) AS rank
           FROM chunks
          WHERE site_id = $2
            AND tsv @@ plainto_tsquery('simple', $1)
          ORDER BY rank DESC
          LIMIT $3`,
        [query, options.siteId, limit],
      );

      let vectorHits: ChunkRow[] = [];
      try {
        vectorHits = await options.db.query<ChunkRow>(
          `SELECT source, url, title, content,
                  (embedding <=> $1::vector) AS distance
             FROM chunks
            WHERE site_id = $2
              AND embedding IS NOT NULL
            ORDER BY embedding <=> $1::vector
            LIMIT $3`,
          [vec, options.siteId, limit * 3],
        );
      } catch {
        vectorHits = [];
      }

      const lexicalHits: SearchHit[] = lexical.map((row) => ({
        source: row.source,
        url: row.url,
        title: row.title,
        content: row.content,
        score: Number(row.rank ?? 0),
      }));

      const semanticHits: SearchHit[] = vectorHits
        .map((row) => {
          const distance = Number(row.distance ?? 1);
          const cosine = 1 - distance;
          return {
            source: row.source,
            url: row.url,
            title: row.title,
            content: row.content,
            score: cosine,
          };
        })
        .filter((hit) => hit.score >= threshold);

      const fused = reciprocalRankFusion([lexicalHits, semanticHits]);
      if (fused.length > 0) {
        return fused.slice(0, limit);
      }

      // Keyword-only fallback when FTS matched nothing and vectors stayed
      // below the 0.4 threshold (typical with the local hash embedder).
      if (lexicalHits.length > 0) {
        return lexicalHits.slice(0, limit).map((hit, i) => ({
          ...hit,
          score: i === 0 ? 1 : Math.max(0.1, 1 - i * 0.1),
        }));
      }

      const like = await options.db.query<ChunkRow>(
        `SELECT source, url, title, content
           FROM chunks
          WHERE site_id = $1
            AND (content ILIKE $2 OR title ILIKE $2)
          LIMIT $3`,
        [options.siteId, `%${query}%`, limit],
      );
      return like.map((row, i) => ({
        source: row.source,
        url: row.url,
        title: row.title,
        content: row.content,
        score: i === 0 ? 1 : Math.max(0.1, 1 - i * 0.1),
      }));
    },
  };
}
