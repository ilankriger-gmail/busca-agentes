import { RRF_K, type SearchHit } from "./types.js";
import { normalizeScores } from "./markdown.js";

export function reciprocalRankFusion(
  rankedLists: SearchHit[][],
  k: number = RRF_K,
): SearchHit[] {
  const scores = new Map<string, { hit: SearchHit; score: number }>();

  for (const list of rankedLists) {
    list.forEach((hit, index) => {
      const key = hit.source;
      const add = 1 / (k + index + 1);
      const current = scores.get(key);
      if (current) {
        current.score += add;
        if (hit.content.length > current.hit.content.length) {
          current.hit = hit;
        }
      } else {
        scores.set(key, { hit, score: add });
      }
    });
  }

  const fused = [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .map(({ hit, score }) => ({ ...hit, score }));

  return normalizeScores(fused);
}
