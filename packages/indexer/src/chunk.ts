import {
  DEFAULT_CHUNK_OVERLAP_RATIO,
  DEFAULT_CHUNK_TOKENS,
} from "@busca-agentes/core";

export interface TextChunk {
  index: number;
  content: string;
}

/**
 * Cloudflare defaults: 1,024 tokens, 10% overlap.
 * Decision: we approximate 1 token ≈ 4 characters (no tokenizer dependency)
 * so the default window is 4096 chars with 410 chars of overlap. Splits prefer
 * paragraph, then sentence, then hard cut.
 */
export function chunkText(
  text: string,
  options?: { tokens?: number; overlapRatio?: number },
): TextChunk[] {
  const tokens = options?.tokens ?? DEFAULT_CHUNK_TOKENS;
  const overlapRatio = options?.overlapRatio ?? DEFAULT_CHUNK_OVERLAP_RATIO;
  const size = tokens * 4;
  const overlap = Math.max(32, Math.floor(size * overlapRatio));
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  if (normalized.length <= size) {
    return [{ index: 0, content: normalized }];
  }

  const chunks: TextChunk[] = [];
  let start = 0;
  let index = 0;
  while (start < normalized.length) {
    let end = Math.min(normalized.length, start + size);
    if (end < normalized.length) {
      const window = normalized.slice(start, end);
      const para = window.lastIndexOf("\n\n");
      const sentence = window.lastIndexOf(". ");
      const cut = para > size * 0.4 ? para : sentence > size * 0.4 ? sentence + 1 : -1;
      if (cut > 0) end = start + cut;
    }
    const content = normalized.slice(start, end).trim();
    if (content) {
      chunks.push({ index, content });
      index += 1;
    }
    if (end >= normalized.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

export function sourcePath(url: string, chunkIndex: number): string {
  const parsed = new URL(url);
  let path = parsed.pathname.replace(/\/$/, "");
  if (!path) path = "/index";
  path = path.replace(/^\//, "");
  if (chunkIndex === 0) return `${path}.md`;
  return `${path}.chunk-${chunkIndex + 1}.md`;
}
