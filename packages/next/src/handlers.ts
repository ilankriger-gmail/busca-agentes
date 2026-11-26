import {
  handleSearchRequest,
  type SearchBackend,
  type SearchHandlerOptions,
} from "@busca-agentes/core";
import { createHostedSearchBackend } from "./hosted.js";

export type AgentSearchMode = "hosted" | "direct";

export interface AgentSearchConfig {
  mode?: AgentSearchMode;
  backend?: SearchBackend;
  apiUrl?: string;
  apiKey?: string;
  quota?: SearchHandlerOptions["quota"];
  siteId?: string;
  maxResults?: number;
  matchThreshold?: number;
}

function configFromEnv(overrides: AgentSearchConfig = {}): AgentSearchConfig {
  return {
    mode:
      overrides.mode ??
      (process.env.BUSCA_AGENTES_MODE as AgentSearchMode | undefined) ??
      (process.env.DATABASE_URL ? "direct" : "hosted"),
    apiUrl:
      overrides.apiUrl ??
      process.env.BUSCA_AGENTES_API_URL ??
      "https://api.busca-agentes.com",
    apiKey: overrides.apiKey ?? process.env.BUSCA_AGENTES_API_KEY ?? "",
    siteId: overrides.siteId ?? process.env.BUSCA_AGENTES_SITE_ID,
    backend: overrides.backend,
    quota: overrides.quota,
    maxResults: overrides.maxResults,
    matchThreshold: overrides.matchThreshold,
  };
}

export function resolveBackend(config: AgentSearchConfig): SearchBackend {
  if (config.backend) return config.backend;
  if (config.mode === "hosted" || !config.backend) {
    if (!config.apiKey) {
      return {
        async search() {
          throw new Error(
            "Missing BUSCA_AGENTES_API_KEY. Run `npx busca-agentes init` or pass a backend.",
          );
        },
      };
    }
    return createHostedSearchBackend({
      apiUrl: config.apiUrl ?? "https://api.busca-agentes.com",
      apiKey: config.apiKey,
    });
  }
  throw new Error("Direct mode requires an explicit backend (Postgres/PGlite).");
}

export type SearchRouteHandlers = {
  GET: (request: Request) => Promise<Response>;
  HEAD: (request: Request) => Promise<Response>;
  QUERY: (request: Request) => Promise<Response>;
  OPTIONS: (request: Request) => Promise<Response>;
};

/**
 * App Router handlers for `app/.well-known/search/route.ts`.
 *
 * Next.js 16.4 does not yet dispatch a QUERY export (PR vercel/next.js#97561
 * is open). GET/HEAD work from the route file. QUERY is served by
 * `createAgentSearchProxy()` which internally GETs this same route.
 * The QUERY export is kept so the file is correct the day Next.js ships it.
 */
export function createSearchHandlers(
  overrides: AgentSearchConfig = {},
): SearchRouteHandlers {
  const handler = async (request: Request) => {
    const config = configFromEnv(overrides);
    try {
      return await handleSearchRequest(request, {
        backend: resolveBackend(config),
        quota: config.quota,
        siteId: config.siteId,
        maxResults: config.maxResults,
        matchThreshold: config.matchThreshold,
      });
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 429) {
        return new Response(
          "Query quota exceeded. This site has used its included 1000 queries this month and has no prepaid credit.",
          {
            status: 429,
            headers: {
              Allow: "GET, HEAD, QUERY",
              "Content-Type": "text/plain; charset=utf-8",
            },
          },
        );
      }
      const message = error instanceof Error ? error.message : "Search failed";
      return new Response(message, {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  };

  return {
    GET: handler,
    HEAD: handler,
    QUERY: handler,
    OPTIONS: handler,
  };
}
