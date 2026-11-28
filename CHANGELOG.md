# Changelog

## 0.2.0 — 2026-11-28

Free and open source (MIT). No account billing.

- Removed public pricing, Stripe/Pix/Mercado Pago checkout, MCP `create_credit_link`, and CLI credit copy.
- Checkout and mock-complete routes return HTTP 410 `billing_removed`.
- Search no longer blocks on a free-tier or prepaid quota. Usage is a query count. Anti-abuse rate limit (~120 req/min/site) may still 429.
- `@busca-agentes/next` adds `<AgentSearchNotice />` (on by default) and `agentSearchLlmsTxt()`. CLI writes `public/llms.txt` citing `/.well-known/search`.
- Home documents the 27/11/2026 measurement: `agent:*` in `<head>` alone → 0/24 search calls; visible endpoint text → OpenCode 8/8, Claude Code 2/8, Codex 0/8.

Packages: `@busca-agentes/core` 0.2.0, `@busca-agentes/indexer` 0.2.0, `@busca-agentes/next` 0.2.0, `@busca-agentes/mcp` 0.2.0, `busca-agentes` 0.2.0.
