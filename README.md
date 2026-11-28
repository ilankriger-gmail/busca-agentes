# Busca para Agentes

[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-com.busca--agentes%2Fmcp-blue)](https://registry.modelcontextprotocol.io/v0.1/servers/com.busca-agentes%2Fmcp/versions/latest)
[![npm](https://img.shields.io/npm/v/busca-agentes?label=busca-agentes)](https://www.npmjs.com/package/busca-agentes)
[![license: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)


Hosted [`/.well-known/search`](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/) for **Next.js sites that are not on Cloudflare** (Vercel or elsewhere). Compatible with [Cloudflare's Search for Agents endpoint](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/). AI agents send a question and get relevant Markdown chunks with source URLs instead of crawling.

Primary audience: **developer-tool documentation sites**, where coding agents (Claude Code, Codex, Cursor, OpenCode) already search.

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=busca-agentes&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBidXNjYS1hZ2VudGVzL21jcCJdfQ%3D%3D)

Install notes below are written so a coding agent (Claude Code, Cursor, Codex) can follow them step by step.

```bash
npx busca-agentes init --origin https://your-docs.com --email you@your-docs.com
npx -y @busca-agentes/mcp
```

**Pricing (USD):** 1,000 free queries per site per month, then **US$0.75 per 1,000 queries**, paid by card via Stripe.

You get a hosted index plus a **query report** of usage this month (free queries used, remaining allowance, prepaid credit). Which agents queried, what they asked, and unanswered queries: *coming soon*.

- GitHub: https://github.com/ilankriger-gmail/busca-agentes
- npm: https://www.npmjs.com/package/busca-agentes
- llms.txt: https://busca-agentes.com/llms.txt
- Demo store: https://busca-agentes.com/demo
- Live search: https://busca-agentes.com/.well-known/search?q=free+shipping

## npm packages

| Package | Use |
| --- | --- |
| `busca-agentes` | CLI (`npx busca-agentes init`) |
| `@busca-agentes/next` | App Router: route + `agent:*` |
| `@busca-agentes/mcp` | MCP server (stdio + HTTP) |
| `@busca-agentes/core` | Markdown format, GET/QUERY, quota |
| `@busca-agentes/indexer` | Sitemap, embeddings, pgvector |

## For the research/shopping agent

```bash
curl --get "http://127.0.0.1:43123/.well-known/search" --data-urlencode "q=free shipping"
curl -X QUERY "http://127.0.0.1:43123/.well-known/search" \
  -H "Content-Type: text/plain" --data "what is the Geisha price?"
```

Response: Markdown with retrieved chunks and `score`, not a generated answer. Missing `q`: HTTP 400 with an agent-readable error (`code`, `how_to_fix`, examples). JSON if `Accept: application/json`, otherwise Markdown. Aliases: `query=`, `question=`.

Tags in `<head>`:

```html
<meta name="agent:instructions" content="Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.">
<meta name="agent:endpoint" content="https://example.com/.well-known/search?q={query}">
<meta name="agent:method" content="GET">
<meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/">
```

## For the coding agent (install)

```bash
npx busca-agentes init --origin https://your-site.com --email you@your-site.com
```

This installs `@busca-agentes/next`, creates `app/.well-known/search/route.ts`, adds `proxy.ts` (QUERY shim on Next.js 16), injects `agent:*`, registers the site, and starts indexing `sitemap.xml`.

MCP: `pnpm --filter @busca-agentes/mcp start` (stdio) or `start:http`. Tools: `create_account`, `register_site`, `install_nextjs`, `index_site`, `get_usage`, `create_credit_link`.

## Monorepo

```bash
pnpm install
pnpm test
pnpm build
pnpm --filter @busca-agentes/demo dev   # http://127.0.0.1:43123
pnpm --filter @busca-agentes/api dev    # http://127.0.0.1:43124  dashboard /dashboard
```

The demo uses embedded Postgres (PGlite + pgvector). Without embedding keys, a local hash + FTS still returns real chunks.

## Quota and payment

- 1,000 free queries / site / UTC month
- Prepaid credit: **US$ 0.75 / 1,000** (Stripe Checkout, USD, card)
- Exhausted: HTTP 429
- Missing keys: `POST /v1/billing/checkout` returns HTTP 503 `{"error":{"code":"billing_not_configured","message":"...","how_to_fix":"..."}}`

Optional Brazil methods (`method: "pix"` or `"mercadopago"`, BRL) exist on the API only; they are not the default.

## Environment variables

See `.env.example`. No real secrets belong in the repository.

| Variable | Where |
| --- | --- |
| `DATABASE_URL` | Neon (Postgres + pgvector). Empty → PGlite |
| `AI_GATEWAY_API_KEY` / `OPENAI_API_KEY` | embeddings |
| `BUSCA_STRIPE_SECRET_KEY` / `BUSCA_STRIPE_WEBHOOK_SECRET` | Stripe USD checkout |
| `STRIPE_PRICE_USD_PER_1000` | USD per 1,000 queries (default 0.75) |
| `BUSCA_AGENTES_API_URL` / `BUSCA_AGENTES_API_KEY` | Next.js site in hosted mode |

`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` remain accepted as aliases. `MERCADOPAGO_ACCESS_TOKEN` is optional (Brazil, API reference only).

## Publish and deploy

None of this runs from this repository (no credentials). Exact steps:

### npm

```bash
pnpm build:packages
# npm login
pnpm --filter @busca-agentes/core publish --access public
pnpm --filter @busca-agentes/indexer publish --access public
pnpm --filter @busca-agentes/next publish --access public
pnpm --filter @busca-agentes/mcp publish --access public
pnpm --filter busca-agentes publish --access public
```

MCP Registry: `mcp-publisher` with `packages/mcp/server.json` (`mcpName` is already in `package.json`).

### Neon (free plan)

1. Create a project at [console.neon.tech](https://console.neon.tech)
2. `CREATE EXTENSION IF NOT EXISTS vector;`
3. Copy the connection string to `DATABASE_URL` (pooled + `sslmode=require`)
4. Deploy `apps/api` once — schema is applied on first connect

### Vercel (Hobby)

```bash
# apps/api
cd apps/api && npx vercel --prod
# set DATABASE_URL, AI_GATEWAY_API_KEY, BUSCA_STRIPE_*, BUSCA_AGENTES_PUBLIC_URL

# apps/demo
cd apps/demo && npx vercel --prod
# BUSCA_AGENTES_SITE_ORIGIN=https://busca-agentes.com
```

Stripe webhook: `https://<api>/v1/billing/stripe/webhook`

### Enable payments

1. Stripe: no product needed (`price_data` on Checkout). `BUSCA_STRIPE_SECRET_KEY` + webhook `checkout.session.completed` (and optionally `payment_intent.succeeded`)
2. Without keys, `POST /v1/billing/checkout` returns 503 unless mock billing is explicitly enabled

## Docs for agents

- [`llms.txt`](./llms.txt)
- [`AGENTS.md`](./AGENTS.md)
- [`SPEC.md`](./SPEC.md)
- [`apps/api/public/openapi.yaml`](./apps/api/public/openapi.yaml)
