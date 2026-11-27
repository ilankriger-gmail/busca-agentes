import {
  ACCEPT_QUERY,
  ALLOW_METHODS,
  DEFAULT_DOCUMENTATION,
  MARKDOWN_CONTENT_TYPE,
  MISSING_QUERY_BODY,
  SEARCH_PATH,
} from "./types.js";
import { searchResponseHeaders } from "./headers.js";

export const MISSING_QUERY_CODE = "missing_query";

export const MISSING_QUERY_HOW_TO_FIX =
  'GET /.well-known/search?q=<text> or QUERY with text/plain body or JSON {"q":"..."}';

export type SearchErrorCode =
  | "missing_query"
  | "unsupported_media_type"
  | "method_not_allowed"
  | "payload_too_large";

export type SearchQueryFailure = {
  ok: false;
  status: number;
  code: SearchErrorCode;
  message: string;
};

export type SearchErrorDocument = {
  error: {
    code: string;
    message: string;
    how_to_fix: string;
    examples: string[];
    documentation: string;
  };
};

const MAX_MARKDOWN_BYTES = 800;

export function requestOrigin(request: Request): string {
  try {
    return new URL(request.url).origin;
  } catch {
    return "";
  }
}

/** True when Accept lists application/json as the preferred concrete type. */
export function acceptPrefersJson(accept: string | null): boolean {
  if (!accept) return false;
  let jsonQ = -1;
  let otherQ = -1;
  for (const part of accept.split(",")) {
    const bits = part.split(";").map((s) => s.trim());
    const type = (bits[0] ?? "").toLowerCase();
    if (!type) continue;
    let q = 1;
    for (const param of bits.slice(1)) {
      const match = /^q=([0-9]*\.?[0-9]+)$/i.exec(param);
      if (match) {
        const n = Number(match[1]);
        q = Number.isFinite(n) ? n : 0;
      }
    }
    if (type === "application/json") {
      jsonQ = Math.max(jsonQ, q);
    } else if (type === "text/markdown" || type === "text/plain" || type === "text/*") {
      otherQ = Math.max(otherQ, q);
    }
  }
  return jsonQ > 0 && jsonQ >= otherQ;
}

export function missingQueryFailure(): SearchQueryFailure {
  return {
    ok: false,
    status: 400,
    code: MISSING_QUERY_CODE,
    message: MISSING_QUERY_BODY,
  };
}

export function searchErrorDocument(
  request: Request,
  failure: SearchQueryFailure,
): SearchErrorDocument {
  const origin = requestOrigin(request);
  const howToFix =
    failure.code === MISSING_QUERY_CODE
      ? MISSING_QUERY_HOW_TO_FIX
      : failure.code === "unsupported_media_type"
        ? "Retry QUERY with Content-Type: text/plain (raw query) or application/json {\"q\":\"...\"}."
        : failure.code === "method_not_allowed"
          ? "Use GET, HEAD, or QUERY on /.well-known/search (Allow: GET, HEAD, QUERY)."
          : "Send a smaller QUERY body.";
  const examples = origin
    ? [
        `${origin}${SEARCH_PATH}?q=example`,
        `${origin}${SEARCH_PATH}?q=free+shipping`,
      ]
    : [`${SEARCH_PATH}?q=example`];
  return {
    error: {
      code: failure.code,
      message: failure.message,
      how_to_fix: howToFix,
      examples,
      documentation: DEFAULT_DOCUMENTATION,
    },
  };
}

export function searchErrorMarkdown(doc: SearchErrorDocument): string {
  const { error } = doc;
  const body = [
    `# ${error.code}`,
    "",
    error.message,
    "",
    `how_to_fix: ${error.how_to_fix}`,
    "",
    "examples:",
    ...error.examples.map((url) => `- ${url}`),
    "",
    `documentation: ${error.documentation}`,
    "",
  ].join("\n");
  if (new TextEncoder().encode(body).length > MAX_MARKDOWN_BYTES) {
    return body.slice(0, MAX_MARKDOWN_BYTES);
  }
  return body;
}

export function describedByLink(docsUrl = DEFAULT_DOCUMENTATION): string {
  return `<${docsUrl}>; rel="describedby"`;
}

export function searchErrorResponse(
  request: Request,
  failure: SearchQueryFailure,
): Response {
  const doc = searchErrorDocument(request, failure);
  const asJson = acceptPrefersJson(request.headers.get("accept"));
  const extra: Record<string, string> = {
    Link: describedByLink(),
  };
  if (asJson) {
    extra["Content-Type"] = "application/json; charset=utf-8";
    return new Response(JSON.stringify(doc), {
      status: failure.status,
      headers: searchResponseHeaders(extra),
    });
  }
  extra["Content-Type"] = MARKDOWN_CONTENT_TYPE;
  return new Response(searchErrorMarkdown(doc), {
    status: failure.status,
    headers: searchResponseHeaders(extra),
  });
}

export function searchErrorHead(
  request: Request,
  failure: SearchQueryFailure,
): Response {
  const asJson = acceptPrefersJson(request.headers.get("accept"));
  return new Response(null, {
    status: failure.status,
    headers: searchResponseHeaders({
      Link: describedByLink(),
      "Content-Type": asJson
        ? "application/json; charset=utf-8"
        : MARKDOWN_CONTENT_TYPE,
      Allow: ALLOW_METHODS,
      "Accept-Query": ACCEPT_QUERY,
    }),
  });
}
