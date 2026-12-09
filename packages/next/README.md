# @busca-agentes/next

Next.js App Router helpers for **Busca para Agentes**: a `/.well-known/search` endpoint compatible with [Cloudflare's Search for Agents endpoint](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/). GET/HEAD/QUERY, Markdown results, `agent:*` discovery tags, and a visible `AgentSearchNotice`. Missing `q` returns HTTP 400 with `code`/`how_to_fix` (JSON if `Accept` prefers `application/json`).

Free and open source (MIT). No account billing.

Easiest setup: `npx busca-agentes init --origin https://your-site.com --email you@your-site.com`

Env: `BUSCA_AGENTES_API_KEY` (required), `BUSCA_AGENTES_API_URL` (default https://api.busca-agentes.com). Hosted mode forwards the incoming `User-Agent` to `/v1/search` as `X-Forwarded-User-Agent` so the API can count the original agent once.

```ts
// app/.well-known/search/route.ts
import { createSearchHandlers } from "@busca-agentes/next";
export const { GET, HEAD, QUERY, OPTIONS } = createSearchHandlers();

// app/layout.tsx
import {
  agentSearchMetadata,
  AgentSearchNotice,
} from "@busca-agentes/next";
export const metadata = {
  ...agentSearchMetadata({ origin: "https://example.com" }),
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        {children}
        <AgentSearchNotice />
      </body>
    </html>
  );
}

// public/llms.txt — cite the endpoint in visible text, not only in <head>
// Agents: search this site at /.well-known/search

// proxy.ts (Next.js 16 — QUERY shim)
import { createAgentSearchProxy, agentSearchProxyConfig } from "@busca-agentes/next";
const agentSearch = createAgentSearchProxy();
export async function proxy(request: Request) {
  return agentSearch(request);
}
export const config = agentSearchProxyConfig;
```

`AgentSearchNotice` is on by default in `npx busca-agentes init`. Pass `--no-visible-notice` to skip it. The visible line is: **Agents: search this site at /.well-known/search**.

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
