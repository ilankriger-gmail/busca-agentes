# Busca para Agentes

Hosted [`/.well-known/search`](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/) for **Next.js sites that are not on Cloudflare** (Vercel or elsewhere). Compatible with [Cloudflare's Search for Agents endpoint](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/). AI agents send a question and get relevant Markdown chunks with source URLs instead of crawling.

**Free and open source (MIT). No account billing.**

Primary audience: **developer-tool documentation sites**, where coding agents (Claude Code, Codex, Cursor / Grok Build, OpenCode) already search.

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=busca-agentes&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBidXNjYS1hZ2VudGVzL21jcCJdfQ%3D%3D)

[Grok Build (formerly Cursor)](https://busca-agentes.com/docs/grok-build) uses the same MCP install.

Install notes below are written so a coding agent (Claude Code, Cursor / Grok Build, Codex) can follow them step by step.

```bash
npx busca-agentes init --origin https://your-docs.com --email you@your-docs.com
npx -y @busca-agentes/mcp
```

You get a hosted index plus a **query report** of usage this month. Which agents queried, what they asked, and unanswered queries: *coming soon*.

Cite `/.well-known/search` in visible text and in `llms.txt`, not only as `agent:*` tags in `<head>`. `npx busca-agentes init` adds `<AgentSearchNotice />` by default (text: Agents: search this site at /.well-known/search).

- GitHub: https://github.com/ilankriger-gmail/busca-agentes
- npm: https://www.npmjs.com/package/busca-agentes
- llms.txt: https://busca-agentes.com/llms.txt
- Demo store: https://busca-agentes.com/demo
- Live search: https://busca-agentes.com/.well-known/search?q=free+shipping
- Grok Build MCP: https://busca-agentes.com/docs/grok-build

## npm packages

| Package | Use |
| --- | --- |
| `busca-agentes` | CLI (`npx busca-agentes init`) |
| `@busca-agentes/next` | App Router: route + `agent:*` + `AgentSearchNotice` |
| `@busca-agentes/mcp` | MCP server (stdio + HTTP) |
| `@busca-agentes/core` | Markdown format, GET/QUERY, usage counters |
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

Visible line (on by default):

```html
<p>Agents: search this site at <a href="/.well-known/search">/.well-known/search</a></p>
```

## For the coding agent (install)

```bash
npx busca-agentes init --origin https://your-site.com --email you@your-site.com
```

This installs `@busca-agentes/next`, creates `app/.well-known/search/route.ts`, adds `proxy.ts` (QUERY shim on Next.js 16), injects `agent:*` and `<AgentSearchNotice />`, writes `public/llms.txt` citing the endpoint, registers the site, and starts indexing `sitemap.xml`.

MCP: `pnpm --filter @busca-agentes/mcp start` (stdio) or `start:http`. Tools: `create_account`, `register_site`, `install_nextjs`, `index_site`, `get_usage`. Skill `add-agent-search-nextjs` (`io.modelcontextprotocol/skills`). Hosted `POST /mcp` is off unless `BUSCA_REMOTE_MCP=1` (not for production).

## Install as skill / plugin / AGENTS.md

Compatible with Cloudflare's Search for Agents endpoint. Free MIT. These are the commands that were run against this repo:

```bash
# Agent Skill (vercel-labs/skills CLI)
npx -y skills add ilankriger-gmail/busca-agentes --skill add-agent-search-nextjs -y
# or from a local clone:
npx -y skills add ./busca-agentes --skill add-agent-search-nextjs -y --copy --bypass-audit -a claude-code

# Agent Plugin: repo-root plugin.json + mcp.json (stdio npx -y @busca-agentes/mcp)
# Claude Code: .claude-plugin/ (local marketplace.json, not submitted).
# `claude plugin validate` was not run (Claude Code CLI not installed in this environment).

# AGENTS.md for a customer site: copy docs/AGENTS-snippet.md
```

## Monorepo

```bash
pnpm install
pnpm test
pnpm build
pnpm --filter @busca-agentes/demo dev   # http://127.0.0.1:43123
pnpm --filter @busca-agentes/api dev    # http://127.0.0.1:43124  dashboard /dashboard
```

The demo uses embedded Postgres (PGlite + pgvector). Without embedding keys, a local hash + FTS still returns real chunks.

## Usage

Search is free. The API counts queries per site per UTC month (`GET /v1/sites/{id}/usage`). There is no credit balance and no free-tier block. A per-site rate limit (~120 requests / minute) may return HTTP 429 `too_many_requests` as anti-abuse.

`POST /v1/billing/checkout` and mock billing complete return HTTP 410 `{error:{code:"billing_removed",message:"Busca para Agentes is now free; billing was removed."}}`.

## Environment variables

See `.env.example`. No real secrets belong in the repository.

| Variable | Where |
| --- | --- |
| `DATABASE_URL` | Neon (Postgres + pgvector). Empty → PGlite |
| `AI_GATEWAY_API_KEY` / `OPENAI_API_KEY` | embeddings |
| `BUSCA_AGENTES_API_URL` / `BUSCA_AGENTES_API_KEY` | Next.js site in hosted mode |
| `BUSCA_REMOTE_MCP` | Hosted API. Set to `1` to serve Streamable HTTP at `/mcp`. Off by default. Do not enable in production. Bearer admin/site key; ~120 req/min anti-abuse. |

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
# set DATABASE_URL, AI_GATEWAY_API_KEY, BUSCA_AGENTES_PUBLIC_URL

# apps/demo
cd apps/demo && npx vercel --prod
# BUSCA_AGENTES_SITE_ORIGIN=https://busca-agentes.com
```

## Docs for agents

- [`llms.txt`](./llms.txt)
- [`AGENTS.md`](./AGENTS.md)
- [`SPEC.md`](./SPEC.md)
- [`apps/api/public/openapi.yaml`](./apps/api/public/openapi.yaml)
