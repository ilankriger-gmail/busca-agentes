# @busca-agentes/next

Next.js App Router helpers for **Busca para Agentes**: a `/.well-known/search` endpoint compatible with [Cloudflare's Search for Agents endpoint](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/). GET/HEAD/QUERY, Markdown results, `agent:*` discovery tags. Missing `q` returns HTTP 400 with `code`/`how_to_fix` (JSON if `Accept` prefers `application/json`).

Easiest setup: `npx busca-agentes init --origin https://your-site.com --email you@your-site.com`

Env: `BUSCA_AGENTES_API_KEY` (required), `BUSCA_AGENTES_API_URL` (default https://api.busca-agentes.com).

Pricing: 1,000 free queries per site per month, then US$ 0.75 per 1,000 (Stripe, USD, card).

```ts
// app/.well-known/search/route.ts
import { createSearchHandlers } from "@busca-agentes/next";
export const { GET, HEAD, QUERY, OPTIONS } = createSearchHandlers();

// app/layout.tsx
import { agentSearchMetadata } from "@busca-agentes/next";
export const metadata = {
  ...agentSearchMetadata({ origin: "https://example.com" }),
};

// proxy.ts (Next.js 16 — QUERY shim)
import { createAgentSearchProxy, agentSearchProxyConfig } from "@busca-agentes/next";
const agentSearch = createAgentSearchProxy();
export async function proxy(request: Request) {
  return agentSearch(request);
}
export const config = agentSearchProxyConfig;
```

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
