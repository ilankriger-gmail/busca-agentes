# Changelog

## 2026-12-09 — Query log + WAG-ready API

Count real agents on hosted search. **Not published** to npm or the MCP Registry. **Not deployed** from this change.

- Additive Neon/PGlite table `query_log` (no DROP/ALTER of existing data). One row per `/v1/search` request. Fire-and-forget (`after()` / try/catch). No raw query, no full IP (truncated IP hash only).
- User-Agent classifier (`agent` | `crawler` | `browser` | `internal` | `unknown`). `@busca-agentes/next` 0.2.2 forwards the original UA as `X-Forwarded-User-Agent` so the demo Node hop is not counted twice.
- Admin-only `GET /v1/admin/query-stats?from=&to=` (Bearer `ba_admin_`). Internal weekly SQL at `apps/api/scripts/weekly-scoreboard.sql`.
- **WAG-ready** beside API keys: verify `oauth-wag+jwt` (ES256, JWKS, registered `iss`, audience, expiry), `POST /oauth/token` jwt-bearer, static `/.well-known/oauth-protected-resource` and `oauth-authorization-server`. Remote `/mcp` still off unless `BUSCA_REMOTE_MCP=1`. Tests use locally signed grants and a mock JWKS, not a real Anthropic credential.

Packages: `@busca-agentes/core` 0.2.2, `@busca-agentes/indexer` 0.2.2, `@busca-agentes/next` 0.2.2. Not published.

## 2026-12-08 — Interoperable Context packaging

MCP, Agent Skills, Agent Plugins, and AGENTS.md. **Not published** to npm or the MCP Registry. **Not submitted** to any plugin directory.

- Agent Skill `skills/add-agent-search-nextjs` checked against [agentskills.io](https://agentskills.io/specification) (`license: MIT`, `compatibility`). Installable with `npx skills add`.
- Portable Agent Plugins 1.0: `plugin.json` + `mcp.json` (stdio `npx -y @busca-agentes/mcp`) + `skills/`.
- Claude Code: `.claude-plugin/plugin.json` and local `marketplace.json` (`source: "./"`).
- Copyable customer rules: `docs/AGENTS-snippet.md`. README and `llms.txt` have an "Install as skill / plugin / AGENTS.md" section.

No npm package version bump.

## 0.3.0 — 2026-12-03

Skills over MCP + Streamable HTTP. **Not published** to npm or the MCP Registry. **Not deployed.** Remote MCP stays off.

- MCP extension `io.modelcontextprotocol/skills` (SEP-2640). SDK 1.32.x has no native `skills/list` / `skills/get`; the server registers them per the spec and advertises `capabilities.extensions["io.modelcontextprotocol/skills"]` plus `resources`. `directoryRead` is not declared.
- Skill **`add-agent-search-nextjs`**: `skill://add-agent-search-nextjs/SKILL.md`, also at `skills/add-agent-search-nextjs/SKILL.md`. Tools `create_account` → `register_site` → `install_nextjs` → `index_site` → `get_usage`. Free MIT; never quote a price. Final check: `GET /.well-known/search?q=...` returns 200.
- Streamable HTTP: `handleMcpHttpRequest` (Web `Request`/`Response`, stateless JSON). Hosted `POST /mcp` behind `BUSCA_REMOTE_MCP=1` (default off). Same Bearer keys as the API; ~120 req/min anti-abuse. Do not enable in production.
- Tests: skills list/get/read and an MCP test client over HTTP listing tools and skills.

Package: `@busca-agentes/mcp` 0.3.0. Other npm packages unchanged.

## 0.2.1 — 2026-12-01

- Docs: `/docs/grok-build` for Grok Build (formerly Cursor) desktop and TUI MCP install.
- Copy: coding-agent lists include Grok Build; READMEs link the docs page.
- MCP registry descriptions shortened to 100 characters. OpenAPI usage text no longer mentions credit.

Packages: `@busca-agentes/core` 0.2.1, `@busca-agentes/indexer` 0.2.1, `@busca-agentes/next` 0.2.1, `@busca-agentes/mcp` 0.2.1, `busca-agentes` 0.2.1.

## 0.2.0 — 2026-11-28

Free and open source (MIT). No account billing.

- Removed public pricing, Stripe/Pix/Mercado Pago checkout, MCP `create_credit_link`, and CLI credit copy.
- Checkout and mock-complete routes return HTTP 410 `billing_removed`.
- Search no longer blocks on a free-tier or prepaid quota. Usage is a query count. Anti-abuse rate limit (~120 req/min/site) may still 429.
- `@busca-agentes/next` adds `<AgentSearchNotice />` (on by default) and `agentSearchLlmsTxt()`. CLI writes `public/llms.txt` citing `/.well-known/search`.
- Home documents the 27/11/2026 measurement: `agent:*` in `<head>` alone → 0/24 search calls; visible endpoint text → OpenCode 8/8, Claude Code 2/8, Codex 0/8.

Packages: `@busca-agentes/core` 0.2.0, `@busca-agentes/indexer` 0.2.0, `@busca-agentes/next` 0.2.0, `@busca-agentes/mcp` 0.2.0, `busca-agentes` 0.2.0.
