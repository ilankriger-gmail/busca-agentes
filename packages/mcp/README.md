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

## Skills (`io.modelcontextprotocol/skills`)

The TypeScript SDK in use (`@modelcontextprotocol/sdk` 1.32.x) advertises `capabilities.extensions` but does not implement `skills/list` or `skills/get`. This package follows [the Skills extension spec](https://modelcontextprotocol.io/extensions/skills/overview) with `setRequestHandler` plus ordinary `resources/read` for `skill://` files. `directoryRead` is not declared.

Skill served: **`add-agent-search-nextjs`** (`skill://add-agent-search-nextjs/SKILL.md`). Same text as `skills/add-agent-search-nextjs/SKILL.md` in the repo.

Install the skill into a coding agent:

```bash
npx -y skills add ilankriger-gmail/busca-agentes --skill add-agent-search-nextjs -y
```

The repo root is also a portable Agent Plugin (`plugin.json` + `mcp.json`) and a Claude Code plugin (`.claude-plugin/`). Not listed on any marketplace.

Methods: `skills/list`, `skills/get`. Unknown URI → JSON-RPC `-32602`.

## Streamable HTTP

Local (127.0.0.1 only): `pnpm --filter @busca-agentes/mcp start:http` → `http://127.0.0.1:3939/mcp`.

Hosted API route `POST /mcp` is **off unless** `BUSCA_REMOTE_MCP=1`. Do not enable in production. Auth is the same Bearer model as the hosted API (`ba_admin_` / `ba_live_`, or a verified WAG token). Rate limit is the same anti-abuse cap (~120 requests / minute / account). stdio remains the supported transport.

MCP Registry name: `com.busca-agentes/mcp`

License: MIT

Source and issues: https://github.com/ilankriger-gmail/busca-agentes
