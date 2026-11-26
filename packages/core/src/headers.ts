import {
  ACCEPT_QUERY,
  ALLOW_METHODS,
  MARKDOWN_CONTENT_TYPE,
  PLAIN_CONTENT_TYPE,
} from "./types.js";

export function searchResponseHeaders(
  extra?: Record<string, string>,
): Headers {
  const headers = new Headers({
    Allow: ALLOW_METHODS,
    "Accept-Query": ACCEPT_QUERY,
    "X-Content-Type-Options": "nosniff",
    ...extra,
  });
  return headers;
}

export function markdownResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: searchResponseHeaders({
      "Content-Type": MARKDOWN_CONTENT_TYPE,
    }),
  });
}

export function plainResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: searchResponseHeaders({
      "Content-Type": PLAIN_CONTENT_TYPE,
    }),
  });
}

export function emptyHead(status: number, markdown: boolean): Response {
  return new Response(null, {
    status,
    headers: searchResponseHeaders({
      "Content-Type": markdown ? MARKDOWN_CONTENT_TYPE : PLAIN_CONTENT_TYPE,
    }),
  });
}

export function methodNotAllowed(): Response {
  return plainResponse("Method Not Allowed", 405);
}

export function quotaExceededResponse(): Response {
  return plainResponse(
    "Query quota exceeded. This site has used its included 1000 queries this month and has no prepaid credit.",
    429,
  );
}
