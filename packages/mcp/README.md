# @busca-agentes/mcp

MCP server for **Busca para Agentes**: a coding agent (Cursor / Grok Build, Claude Code, Codex) can add a `/.well-known/search` endpoint to a Next.js site and operate it. Compatible with Cloudflare's Search for Agents endpoint.

Free and open source (MIT). No account billing.

Install notes below are written so a coding agent (Claude Code, Cursor / Grok Build, Codex) can follow them step by step.

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=busca-agentes&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIkBidXNjYS1hZ2VudGVzL21jcCJdfQ%3D%3D)

Grok Build (formerly Cursor): https://busca-agentes.com/docs/grok-build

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
| `install_nextjs` | Writes the route, proxy, llms.txt, and metadata into a Next.js app |
| `index_site` | Crawls the sitemap and indexes pages |
| `get_usage` | Query count this month |

MCP Registry name: `com.busca-agentes/mcp`

License: MIT

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
