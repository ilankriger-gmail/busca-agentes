export type ClientKind =
  | "agent"
  | "crawler"
  | "browser"
  | "internal"
  | "unknown";

export interface ClientClassification {
  kind: ClientKind;
  /** Heuristic note; never stored as a public API field. */
  note?: string;
}

const INTERNAL_MARKERS = [
  /\bbusca-agentes-next\b/i,
  /\bbusca-agentes-hosted\b/i,
  /\bx-busca-internal\b/i,
];

/**
 * Crawlers first: several bots share a vendor prefix with a user-agent
 * (GPTBot vs ChatGPT-User, PerplexityBot vs Perplexity-User, ClaudeBot vs
 * Claude-User, OAI-SearchBot vs ChatGPT-User).
 */
const CRAWLER_MARKERS = [
  /googlebot/i,
  /google-extended/i,
  /bingbot/i,
  /bingpreview/i,
  /applebot/i,
  /duckduckbot/i,
  /yandex(bot|images)/i,
  /baiduspider/i,
  /bytespider/i,
  /petalbot/i,
  /dotbot/i,
  /mj12bot/i,
  /ahrefsbot/i,
  /semrushbot/i,
  /rogerbot/i,
  /screaming frog/i,
  /ia_archiver/i,
  /ccbot/i,
  /amazonbot/i,
  /facebookexternalhit/i,
  /facebot/i,
  /twitterbot/i,
  /slackbot/i,
  /linkedinbot/i,
  /whatsapp/i,
  /telegrambot/i,
  /gptbot/i,
  /oai-searchbot/i,
  /chatgpt-user/i, // overridden below — ChatGPT-User is an agent; listed only as a reminder
  /claudebot/i,
  /anthropic-ai/i,
  /perplexitybot/i,
  /amazonbot/i,
];

const AGENT_MARKERS: Array<{ re: RegExp; note?: string }> = [
  { re: /claude-user/i },
  { re: /chatgpt-user/i },
  { re: /perplexity-user/i },
  { re: /claude-code/i },
  { re: /\bcursor\b/i },
  { re: /\bcodex\b/i },
  { re: /opencode/i },
  { re: /openai-codex/i },
  { re: /grok/i },
  { re: /\bundici\b/i, note: "node/undici HTTP client; treated as agent" },
  { re: /^node(\/|$)/i, note: "Node.js HTTP client; treated as agent" },
  { re: /node\.js/i, note: "Node.js HTTP client; treated as agent" },
  { re: /node-fetch/i, note: "node-fetch; treated as agent" },
  { re: /python-httpx/i, note: "python-httpx; treated as agent" },
  { re: /python-requests/i, note: "python-requests; treated as agent" },
  { re: /\baiohttp\b/i, note: "aiohttp; treated as agent" },
  { re: /^curl\//i, note: "curl; treated as agent (often a coding agent)" },
  { re: /^wget\//i, note: "wget; treated as agent" },
  { re: /^httpie/i, note: "HTTPie; treated as agent" },
  { re: /go-http-client/i, note: "Go HTTP client; treated as agent" },
  { re: /\baxios\b/i, note: "axios; treated as agent" },
];

/** Crawler list without ChatGPT-User (that one is an agent). */
const CRAWLERS = CRAWLER_MARKERS.filter(
  (re) => !re.source.toLowerCase().includes("chatgpt-user"),
);

const BOT_WORD = /\b(bot|crawler|spider|slurp)\b/i;

function looksLikeBrowser(ua: string): boolean {
  if (!/^mozilla\/\d/i.test(ua)) return false;
  if (BOT_WORD.test(ua)) return false;
  return /(?:chrome|chromium|safari|firefox|edg|opr|opera)\//i.test(ua);
}

/**
 * Classify a User-Agent for query logging. Does not store or return the query.
 *
 * `node`/`undici`/`curl` are **agent** (with a note): coding agents often use
 * those clients. The hosted Next proxy marks itself `internal` via its own UA
 * (`busca-agentes-next`) and forwards the original UA in
 * `X-Forwarded-User-Agent`.
 */
export function classifyUserAgent(
  userAgent: string | null | undefined,
): ClientClassification {
  const ua = (userAgent ?? "").trim();
  if (!ua) return { kind: "unknown", note: "empty user-agent" };

  for (const re of INTERNAL_MARKERS) {
    if (re.test(ua)) return { kind: "internal" };
  }

  for (const re of CRAWLERS) {
    if (re.test(ua)) return { kind: "crawler" };
  }

  if (BOT_WORD.test(ua) && !/claude-user|chatgpt-user|perplexity-user/i.test(ua)) {
    return { kind: "crawler" };
  }

  for (const { re, note } of AGENT_MARKERS) {
    if (re.test(ua)) return note ? { kind: "agent", note } : { kind: "agent" };
  }

  if (looksLikeBrowser(ua)) return { kind: "browser" };

  return { kind: "unknown" };
}

export const FORWARDED_UA_HEADER = "x-forwarded-user-agent";
export const ENTRY_PATH_HEADER = "x-busca-entry-path";

export const SEARCH_ENTRY_PATHS = ["/.well-known/search", "/v1/search"] as const;
export type SearchEntryPath = (typeof SEARCH_ENTRY_PATHS)[number];

export function effectiveUserAgent(headers: Headers): string | null {
  const forwarded = headers.get(FORWARDED_UA_HEADER)?.trim();
  if (forwarded) return forwarded;
  const ua = headers.get("user-agent")?.trim();
  return ua || null;
}

export function searchEntryPath(headers: Headers, fallback: SearchEntryPath = "/v1/search"): SearchEntryPath {
  const raw = headers.get(ENTRY_PATH_HEADER)?.trim();
  if (raw === "/.well-known/search" || raw === "/v1/search") return raw;
  return fallback;
}
