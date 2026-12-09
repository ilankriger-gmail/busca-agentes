export {
  SEARCH_PATH,
  DEFAULT_INSTRUCTIONS,
  DEFAULT_DOCUMENTATION,
  FREE_QUERIES_PER_MONTH,
  PREPAID_USD_PER_1000,
  DEFAULT_MAX_RESULTS,
  DEFAULT_MATCH_THRESHOLD,
  DEFAULT_CHUNK_TOKENS,
  DEFAULT_CHUNK_OVERLAP_RATIO,
  RRF_K,
  DEFAULT_EMBEDDING_DIMENSION,
  ALLOW_METHODS,
  ACCEPT_QUERY,
  MARKDOWN_CONTENT_TYPE,
  PLAIN_CONTENT_TYPE,
  MISSING_QUERY_BODY,
} from "./types.js";
export type {
  SearchHit,
  SearchBackend,
  QuotaBucket,
  QuotaDecision,
  QuotaExhausted,
  QuotaResult,
  QuotaStore,
  AgentDiscovery,
  SearchHandlerOptions,
} from "./types.js";

export {
  formatSearchMarkdown,
  normalizeScores,
  parseSearchMarkdown,
} from "./markdown.js";
export { parseSearchQuery, firstQueryAlias } from "./query.js";
export {
  acceptPrefersJson,
  describedByLink,
  missingQueryFailure,
  MISSING_QUERY_CODE,
  MISSING_QUERY_HOW_TO_FIX,
  requestOrigin,
  searchErrorDocument,
  searchErrorHead,
  searchErrorMarkdown,
  searchErrorResponse,
} from "./errors.js";
export type {
  SearchErrorCode,
  SearchErrorDocument,
  SearchQueryFailure,
} from "./errors.js";
export {
  searchResponseHeaders,
  markdownResponse,
  plainResponse,
  emptyHead,
  methodNotAllowed,
  quotaExceededResponse,
} from "./headers.js";
export {
  monthKey,
  decideQuota,
  prepaidQueriesForUsd,
  usdForPrepaidQueries,
  createMemoryQuotaStore,
} from "./quota.js";
export { reciprocalRankFusion } from "./rrf.js";
export { handleSearchRequest } from "./handler.js";
export {
  classifyUserAgent,
  effectiveUserAgent,
  searchEntryPath,
  FORWARDED_UA_HEADER,
  ENTRY_PATH_HEADER,
  SEARCH_ENTRY_PATHS,
} from "./user-agent.js";
export type {
  ClientKind,
  ClientClassification,
  SearchEntryPath,
} from "./user-agent.js";
export {
  agentDiscovery,
  agentMetaTags,
  agentYamlFrontMatter,
} from "./discovery.js";
