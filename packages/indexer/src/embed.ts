import { DEFAULT_EMBEDDING_DIMENSION } from "@busca-agentes/core";

export interface Embedder {
  dimension: number;
  embed(texts: string[]): Promise<number[][]>;
}

/**
 * Token-hash embedding used when no API key is set.
 * Combined with Postgres full-text search this is enough for the local demo
 * and for tests. Production should set AI_GATEWAY_API_KEY or OPENAI_API_KEY.
 */
export function createHashEmbedder(
  dimension = DEFAULT_EMBEDDING_DIMENSION,
): Embedder {
  return {
    dimension,
    async embed(texts: string[]) {
      return texts.map((text) => hashEmbedding(text, dimension));
    },
  };
}

export function hashEmbedding(
  text: string,
  dimension = DEFAULT_EMBEDDING_DIMENSION,
): number[] {
  const vec = new Array<number>(dimension).fill(0);
  const tokens = text.toLowerCase().split(/\W+/).filter(Boolean);
  for (const token of tokens) {
    const h = fnv1a(token);
    vec[h % dimension] += 1;
    const h2 = Math.imul(h, 0x9e3779b9) >>> 0;
    vec[h2 % dimension] += 0.5;
    if (token.length > 3) {
      const tri = fnv1a(token.slice(0, 3));
      vec[tri % dimension] += 0.25;
    }
  }
  return l2normalize(vec);
}

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function l2normalize(vec: number[]): number[] {
  let sum = 0;
  for (const n of vec) sum += n * n;
  const norm = Math.sqrt(sum) || 1;
  return vec.map((n) => n / norm);
}

export function createOpenAiCompatibleEmbedder(options: {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  dimension?: number;
}): Embedder {
  const baseUrl = (options.baseUrl ?? "https://api.openai.com/v1").replace(
    /\/$/,
    "",
  );
  const model = options.model ?? "text-embedding-3-small";
  const dimension = options.dimension ?? DEFAULT_EMBEDDING_DIMENSION;

  return {
    dimension,
    async embed(texts: string[]) {
      if (texts.length === 0) return [];
      const res = await fetch(`${baseUrl}/embeddings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model, input: texts, dimensions: dimension }),
      });
      if (!res.ok) {
        const detail = await res.text();
        throw new Error(`Embedding request failed (${res.status}): ${detail}`);
      }
      const json = (await res.json()) as {
        data: Array<{ embedding: number[]; index: number }>;
      };
      return json.data
        .sort((a, b) => a.index - b.index)
        .map((row) => padOrTrim(row.embedding, dimension));
    },
  };
}

function padOrTrim(vec: number[], dimension: number): number[] {
  if (vec.length === dimension) return vec;
  if (vec.length > dimension) return vec.slice(0, dimension);
  return [...vec, ...new Array(dimension - vec.length).fill(0)];
}

export function embedderFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): Embedder {
  const gatewayKey = env.AI_GATEWAY_API_KEY ?? env.VERCEL_AI_GATEWAY_API_KEY;
  const openaiKey = env.OPENAI_API_KEY;
  const model =
    env.EMBEDDING_MODEL ??
    (gatewayKey ? "openai/text-embedding-3-small" : "text-embedding-3-small");
  const dimension = env.EMBEDDING_DIMENSION
    ? Number(env.EMBEDDING_DIMENSION)
    : DEFAULT_EMBEDDING_DIMENSION;

  if (gatewayKey) {
    return createOpenAiCompatibleEmbedder({
      apiKey: gatewayKey,
      baseUrl: env.AI_GATEWAY_BASE_URL ?? "https://ai-gateway.vercel.sh/v1",
      model,
      dimension,
    });
  }
  if (openaiKey) {
    return createOpenAiCompatibleEmbedder({
      apiKey: openaiKey,
      baseUrl: env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
      model,
      dimension,
    });
  }
  return createHashEmbedder(dimension);
}
