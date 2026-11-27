# @busca-agentes/mcp

MCP server for **Busca para Agentes**: lets a coding agent (Cursor, Claude Code, Codex…) add a `/.well-known/search` endpoint to a Next.js site and operate it.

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
| `get_usage` | Free queries used this month and prepaid credit |
| `create_credit_link` | Payment link (Stripe USD, or Pix/Mercado Pago in BRL for Brazil) for the human owner to buy credit |

Pricing: 1,000 free queries/site/month, then US$ 0.75 per 1,000 (Stripe, USD). Pix in BRL is an option for Brazil.

MCP Registry name: `com.busca-agentes/mcp`

License: MIT

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
