/**
 * Next.js 16 `proxy.ts` helper. Intercepts HTTP QUERY (RFC 10008) for
 * `/.well-known/search` and forwards it as GET, because App Router route
 * handlers do not dispatch QUERY yet (PR vercel/next.js#97561).
 *
 * GET is still handled by the route file so the endpoint works even if the
 * app has no proxy.ts.
 */
export function createAgentSearchProxy() {
  return async function proxy(request: Request): Promise<Response | undefined> {
    const url = new URL(request.url);
    if (url.pathname !== "/.well-known/search") return undefined;
    if (request.method.toUpperCase() !== "QUERY") return undefined;

    const { parseSearchQuery } = await import("@busca-agentes/core");
    const parsed = await parseSearchQuery(request);
    if (!parsed.ok) {
      return new Response(parsed.body, {
        status: parsed.status,
        headers: {
          Allow: "GET, HEAD, QUERY",
          "Accept-Query": "text/plain, application/json",
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }

    const target = new URL(request.url);
    const headers = new Headers();
    headers.set("Accept", "text/markdown");
    if (parsed.q.length > 1800) {
      headers.set("x-agent-search-q", parsed.q);
      target.searchParams.delete("q");
    } else {
      target.searchParams.set("q", parsed.q);
    }

    return fetch(target, { method: "GET", headers });
  };
}

export const agentSearchProxyConfig = {
  matcher: "/.well-known/search",
};
