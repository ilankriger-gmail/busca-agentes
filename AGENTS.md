# AGENTS.md

This repository is **Busca para Agentes**: a Search for Agents implementation for Next.js sites outside Cloudflare.

## Who you are talking to

- **Research/shopping agents** consume `/.well-known/search` on the *customer site* (see `apps/demo`). Prefer that over crawling. Compatible with Cloudflare's Search for Agents endpoint.
- **Coding agents** install with `npx busca-agentes init`, `npx skills add ilankriger-gmail/busca-agentes --skill add-agent-search-nextjs`, or MCP `npx -y @busca-agentes/mcp`. Copyable site rules: `docs/AGENTS-snippet.md`.

## Layout

- `packages/core` — Markdown format, GET/QUERY parser, quota math, HTTP handler, User-Agent classifier
- `packages/indexer` — sitemap, extract, chunk, embed, pgvector hybrid search, PGlite/Neon, `query_log`
- `packages/next` — App Router handlers, `agent:*` metadata, QUERY `proxy.ts` shim, forwards original User-Agent to the hosted API
- `packages/cli` — `npx busca-agentes init`
- `packages/mcp` — stdio + streamable HTTP MCP, Skills extension (`io.modelcontextprotocol/skills`), `server.json`
- `skills/` — Agent Skills (`add-agent-search-nextjs`) for `npx skills add` and for the MCP skills extension
- `plugin.json` + `mcp.json` — portable Agent Plugins 1.0 (skill + stdio MCP)
- `.claude-plugin/` — Claude Code plugin manifest + local marketplace (not submitted to any directory)
- `apps/api` — multi-tenant hosted API + usage dashboard
- `apps/demo` — Serra Verde Café, live `/.well-known/search` on port 43123

## Commands

```
pnpm install
pnpm test
pnpm build
pnpm --filter @busca-agentes/demo dev
```

Demo: `http://127.0.0.1:43123/.well-known/search?q=frete+gratis`

## Contract

Follow `SPEC.md` and `llms.txt`. Do not invent extra query parameters on the public endpoint. Do not return a generated answer. Do not put secrets in git.

## Next.js QUERY

App Router 16.4 does not dispatch `export async function QUERY`. Keep the export and the `proxy.ts` shim until Next.js ships RFC 10008 route handlers.
