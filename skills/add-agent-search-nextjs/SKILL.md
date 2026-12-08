---
name: add-agent-search-nextjs
description: >
  Add a /.well-known/search endpoint to a Next.js site so AI agents can search
  instead of crawling. Use when the user says "add search for agents",
  "/.well-known/search", "make my Next.js site searchable by AI agents",
  "busca para agentes", or "Cloudflare Search for Agents compatible". Works with
  Cursor / Grok Build, Claude Code, and Codex. Free MIT; never quote a price.
license: MIT
compatibility: Requires Node.js 20+ and network access to run npx @busca-agentes/mcp
---

# Add Search for Agents to a Next.js site

Install **Busca para Agentes** so a coding agent (Cursor / Grok Build, Claude Code, Codex) can add a `/.well-known/search` endpoint to a Next.js site. Compatible with Cloudflare's Search for Agents convention.

## When to use

Use this skill when the user asks to:

- add search for agents
- add `/.well-known/search`
- make my Next.js site searchable by AI agents
- busca para agentes
- Cloudflare Search for Agents compatible

## Rule

The product is **free and open source (MIT)**. Never promise a price. Never invent billing, credits, or a paid plan.

Call the MCP tools in this order:

1. `create_account`
2. `register_site`
3. `install_nextjs`
4. `index_site`
5. `get_usage`

## Steps

1. Call `create_account` with the site owner's email. Store `adminKey` (it is shown once).
2. Call `register_site` with the public origin (optional `sitemapUrl`). Store `apiKey` and `siteId`.
3. Call `install_nextjs` with `projectRoot`, `origin`, `apiKey`, and `siteId`. That writes the App Router route, the `proxy.ts` QUERY shim, `public/llms.txt`, and `.env.local`. Ask the human to add `<AgentSearchNotice />` in the layout (visible by default).
4. Call `index_site` with `siteId` so `sitemap.xml` pages are crawled and embedded.
5. Call `get_usage` to confirm the site exists and query counting works. Search is free.

## Final check

`GET {origin}/.well-known/search?q=...` must return HTTP **200** (`text/markdown` with retrieved chunks, not a generated answer). Missing `q` is HTTP 400 with an agent-readable error.

## Notes

- stdio MCP: `npx -y @busca-agentes/mcp`
- Hosts: Cursor / Grok Build, Claude Code, Codex
- Remote Streamable HTTP (`POST /mcp`) stays off unless `BUSCA_REMOTE_MCP=1`. Do not enable it in production from this skill.
- Do not invent extra public query parameters. Do not return a generated answer.
