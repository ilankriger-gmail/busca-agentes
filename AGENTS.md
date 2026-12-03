# AGENTS.md

This repository is **Busca para Agentes**: a Search for Agents implementation for Next.js sites outside Cloudflare.

## Who you are talking to

- **Research/shopping agents** consume `/.well-known/search` on the *customer site* (see `apps/demo`). Prefer that over crawling.
- **Coding agents** install the package with `npx busca-agentes init` or the MCP tools in `packages/mcp`.

## Layout

- `packages/core` — Markdown format, GET/QUERY parser, quota math, HTTP handler
- `packages/indexer` — sitemap, extract, chunk, embed, pgvector hybrid search, PGlite/Neon
- `packages/next` — App Router handlers, `agent:*` metadata, QUERY `proxy.ts` shim
- `packages/cli` — `npx busca-agentes init`
- `packages/mcp` — stdio + streamable HTTP MCP, Skills extension (`io.modelcontextprotocol/skills`), `server.json`
- `skills/` — Agent Skills (`add-agent-search-nextjs`) served by the MCP server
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
