export const SEARCH_PATH = "/.well-known/search";

export const DEFAULT_INSTRUCTIONS =
  "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.";

export const DEFAULT_DOCUMENTATION =
  "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/";

export const FREE_QUERIES_PER_MONTH = 1000;
export const PREPAID_USD_PER_1000 = 0.75;
export const DEFAULT_MAX_RESULTS = 10;
export const DEFAULT_MATCH_THRESHOLD = 0.4;
export const DEFAULT_CHUNK_TOKENS = 1024;
export const DEFAULT_CHUNK_OVERLAP_RATIO = 0.1;
export const RRF_K = 60;
export const DEFAULT_EMBEDDING_DIMENSION = 1536;

export const ALLOW_METHODS = "GET, HEAD, QUERY";
export const ACCEPT_QUERY = "text/plain, application/json";
export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";
export const PLAIN_CONTENT_TYPE = "text/plain; charset=utf-8";

export const MISSING_QUERY_BODY = "Missing query parameter: ?q=";

export interface SearchHit {
  source: string;
  url: string;
  title: string;
  content: string;
  score: number;
}

export interface SearchBackend {
  search(
    query: string,
    options: { limit: number; threshold: number },
  ): Promise<SearchHit[]>;
}

export type QuotaBucket = "free" | "credit";

export interface QuotaDecision {
  ok: true;
  bucket: QuotaBucket;
}

export interface QuotaExhausted {
  ok: false;
  reason: "exhausted";
  usedFree: number;
  credits: number;
  freeLimit: number;
}

export type QuotaResult = QuotaDecision | QuotaExhausted;

export interface QuotaStore {
  consume(siteId: string): Promise<QuotaResult>;
}

export interface AgentDiscovery {
  instructions: string;
  endpoint: string;
  method: "GET";
  documentation: string;
}

export interface SearchHandlerOptions {
  backend: SearchBackend;
  quota?: QuotaStore;
  siteId?: string;
  maxResults?: number;
  matchThreshold?: number;
  origin?: string;
}
