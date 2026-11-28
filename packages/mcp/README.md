# @busca-agentes/mcp

MCP server for **Busca para Agentes**: a coding agent (Cursor, Claude Code, Codex) can add a `/.well-known/search` endpoint to a Next.js site and operate it. Compatible with Cloudflare's Search for Agents endpoint.

Install notes below are written so a coding agent (Claude Code, Cursor, Codex) can follow them step by step.

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=busca-agentes&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBidXNjYS1hZ2VudGVzL21jcCJdfQ%3D%3D)

## Install

```json
{
  "mcpServers": {
    "busca-agentes": {
      "command": "npx",
      "args": ["-y", "@busca-agentes/mcp"]
    }
  }
}
```

Optional env: `BUSCA_AGENTES_API_URL` (default https://api.busca-agentes.com), `BUSCA_AGENTES_ADMIN_KEY`, `BUSCA_AGENTES_API_KEY`.

## Tools

| Tool | What it does |
| --- | --- |
| `create_account` | Creates an account; returns an admin key (store it) |
| `register_site` | Registers a site origin; returns the site API key and env vars |
| `install_nextjs` | Writes the route, proxy and metadata into a Next.js app |
| `index_site` | Crawls the sitemap and indexes pages |
| `get_usage` | Free queries used this month and prepaid credit (query report) |
| `create_credit_link` | Stripe Checkout URL in USD for the human owner to buy credit |

Pricing: 1,000 free queries/site/month, then US$ 0.75 per 1,000 (Stripe, USD, card).

MCP Registry name: `com.busca-agentes/mcp`

License: MIT

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
