import { parseSearchQuery } from "./query.js";
import { formatSearchMarkdown } from "./markdown.js";
import {
  emptyHead,
  markdownResponse,
  methodNotAllowed,
  plainResponse,
  quotaExceededResponse,
  searchResponseHeaders,
} from "./headers.js";
import {
  DEFAULT_MATCH_THRESHOLD,
  DEFAULT_MAX_RESULTS,
  type SearchHandlerOptions,
} from "./types.js";

export async function handleSearchRequest(
  request: Request,
  options: SearchHandlerOptions,
): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: searchResponseHeaders(),
    });
  }

  if (!["GET", "HEAD", "QUERY"].includes(method)) {
    return methodNotAllowed();
  }

  const parsed = await parseSearchQuery(request);
  if (!parsed.ok) {
    if (method === "HEAD") {
      return emptyHead(parsed.status, false);
    }
    return plainResponse(parsed.body, parsed.status);
  }

  if (options.quota && options.siteId) {
    const quota = await options.quota.consume(options.siteId);
    if (!quota.ok) {
      if (method === "HEAD") return emptyHead(429, false);
      return quotaExceededResponse();
    }
  }

  const hits = await options.backend.search(parsed.q, {
    limit: options.maxResults ?? DEFAULT_MAX_RESULTS,
    threshold: options.matchThreshold ?? DEFAULT_MATCH_THRESHOLD,
  });

  const body = formatSearchMarkdown(parsed.q, hits);
  if (method === "HEAD") {
    return emptyHead(200, true);
  }
  return markdownResponse(body, 200);
}
