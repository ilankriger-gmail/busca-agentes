# busca-agentes

Add a **`/.well-known/search`** endpoint to any **Next.js** site, compatible with [Cloudflare's Search for Agents endpoint](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/), so AI agents can search your content instead of crawling it.

Free and open source (MIT). No account billing.

Install notes below are written so a coding agent (Claude Code, Cursor / Grok Build, Codex) can follow them step by step.

Grok Build (formerly Cursor) MCP: https://busca-agentes.com/docs/grok-build

## One command

```bash
npx busca-agentes init --origin https://your-site.com --email you@your-site.com
```

This installs `@busca-agentes/next`, creates `app/.well-known/search/route.ts`, adds `proxy.ts` (HTTP QUERY shim for Next.js 16), injects the `agent:*` meta tags and a visible `<AgentSearchNotice />` (text: Agents: search this site at /.well-known/search), writes `public/llms.txt` citing the endpoint, registers the site on the hosted API (https://api.busca-agentes.com) and indexes your `sitemap.xml`. It writes `BUSCA_AGENTES_*` keys to `.env.local`; copy them to your host's environment variables and redeploy.

Pass `--no-visible-notice` to skip the footer line.

## What agents get

- `GET https://your-site.com/.well-known/search?q=...` → Markdown with the best page chunks and scores
- `QUERY` with `text/plain` or `{"q": "..."}`
- `Allow: GET, HEAD, QUERY`, `Accept-Query: text/plain, application/json`

Live demo: https://busca-agentes.com/.well-known/search?q=frete
Store pages: https://busca-agentes.com/demo

## Related

- `@busca-agentes/next` — route handlers, metadata, `AgentSearchNotice`, proxy
- `@busca-agentes/mcp` — MCP server (create_account, register_site, install_nextjs, index_site, get_usage)
- Docs for agents: https://api.busca-agentes.com/llms.txt · https://api.busca-agentes.com/llms-full.txt · https://api.busca-agentes.com/openapi.yaml

License: MIT

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
