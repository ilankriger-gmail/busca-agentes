# AGENTS.md snippet (copy onto a customer Next.js site)

Paste the block below into the site's `AGENTS.md` (create the file at the repo root if it does not exist). Compatible with Cloudflare's Search for Agents endpoint. Free MIT.

~~~~markdown
## Agent search (`/.well-known/search`)

This site is compatible with Cloudflare's Search for Agents endpoint.

### If you are a research or shopping agent

Do not crawl every page. Call:

GET /.well-known/search?q={query}

or QUERY /.well-known/search with a text/plain body. Response is Markdown chunks with source URLs, not a generated answer. Missing `q` is HTTP 400.

### If you are a coding agent installing this on a Next.js App Router site

Prefer one of:

    npx busca-agentes init --origin https://YOUR-SITE --email you@YOUR-SITE
    npx -y skills add ilankriger-gmail/busca-agentes --skill add-agent-search-nextjs -y
    npx -y @busca-agentes/mcp

MCP tools, in order: create_account → register_site → install_nextjs → index_site → get_usage.

Final check: GET https://YOUR-SITE/.well-known/search?q=... returns HTTP 200.
~~~~
