# Search for Agents — spec notes and decisions

Sources:

- https://blog.cloudflare.com/search-for-agents/
- https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
- Live endpoint `https://developers.cloudflare.com/.well-known/search` (2026-11-26)

This project implements the **public contract** (URL, methods, Markdown shape, discovery tags). It does not use Cloudflare AI Search.

## Observed contract (followed)

| Item | Behavior |
| --- | --- |
| Path | `/.well-known/search` |
| GET | `?q=` required |
| QUERY | RFC 10008. Body `text/plain` (raw query) or `application/json` `{"q":"..."}` |
| Missing/empty `q` | HTTP **400**. Agent-readable body: JSON `{error:{code,message,how_to_fix,examples,documentation}}` when `Accept` prefers `application/json`, otherwise `text/markdown` with the same fields (under 800 bytes). `Link: rel=describedby` points at the Cloudflare docs. Aliases `query=` / `question=` are accepted when `q` is absent. Cloudflare’s live endpoint still returns the bare string `Missing query parameter: ?q=`; we keep the success Markdown contract. |
| Success | HTTP 200, `Content-Type: text/markdown; charset=utf-8` |
| Headers | `Allow: GET, HEAD, QUERY` and `Accept-Query: text/plain, application/json` |
| Body | retrieved chunks, **not** a generated answer |
| Markdown | `# Search results for: "{query}"` then `## {source} (score: 0.000)` then chunk, separated by `---` |
| Score | three decimals; top hit `1.000` |
| Source | path-like, often ending in `.md` |
| Discovery HTML | `agent:instructions`, `agent:endpoint` (`…/.well-known/search?q={query}`), `agent:method` (`GET`), `agent:documentation`. Also a visible `AgentSearchNotice` and `llms.txt` citing `/.well-known/search` — head tags alone are not enough. |
| Discovery Markdown | YAML `agent:` front matter with the same four fields |
| Default retrieval | hybrid (vector + keyword), max 10 chunks, match threshold `0.4`, chunk ~1024 tokens / 10% overlap |

Cloudflare OPTIONS on the live endpoint returns **405**. We return **204** with `Allow` / `Accept-Query` instead, matching RFC 10008 discovery. GET/QUERY/HEAD match the live endpoint.

## Ambiguities — decisions

1. **QUERY without Content-Type / `application/x-www-form-urlencoded`**  
   `curl -X QUERY --data '…'` sends urlencoded. We accept it: if a `q` field exists, use it; otherwise use the raw body. Missing Content-Type is treated as `text/plain`. Other types → 415.

2. **QUERY on Next.js App Router**  
   Next.js 16.4 documents GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS only. PR [vercel/next.js#97561](https://github.com/vercel/next.js/pull/97561) adds QUERY but is not in 16.4.6.  
   Decision: export `QUERY` from the route module (forward-compatible) **and** intercept QUERY in `proxy.ts`, forwarding it as GET to the same path. Tests call `handleSearchRequest` with `method: "QUERY"` directly.

3. **Empty result set**  
   200 with only the H1 line. No extra “no results” sentence (agents treat an empty hit list as empty).

4. **Internal long QUERY**  
   If the query is longer than ~1800 characters, `proxy.ts` sends it in `x-agent-search-q` instead of the URL. Not part of the public spec.

5. **Tokenization**  
   No tokenizer dependency. 1 token ≈ 4 characters (4096 char window, 410 overlap).

6. **Embeddings**  
   Default: OpenAI-compatible `text-embedding-3-small` at 1536 dims via Vercel AI Gateway (`AI_GATEWAY_API_KEY`) or `OPENAI_API_KEY`. Without keys: deterministic token-hash embedding plus Postgres FTS. Hybrid fusion is Reciprocal Rank Fusion (`k=60`) then min-max to 1.000. Vector hits below cosine 0.4 are dropped; FTS hits are kept. If both are empty, `ILIKE` fallback.

7. **Usage (no billing)**  
   Search is free. Queries are counted per site per UTC calendar month for the usage report. There is no credit balance and no free-tier block. HTTP 429 is reserved for a short anti-abuse rate limit (~120 requests / minute / site), not for payment.

8. **Billing removed (2026-11-28)**  
   Product is free and open source (MIT). `POST /v1/billing/checkout` and mock complete return HTTP 410 `Busca para Agentes is now free; billing was removed.` Existing payment tables are kept; no destructive SQL. Stripe webhook routes remain so the dashboard endpoint is unchanged.

9. **OPTIONS**  
   204 + Allow, not Cloudflare’s 405.

10. **Auth on `/.well-known/search`**  
    Public, like Cloudflare. The Next.js site calls the hosted API with a server-side key; visiting agents never see that key.

11. **Local database**  
    When `DATABASE_URL` is unset, PGlite (Postgres WASM + pgvector) is used. Production: Neon + pgvector.

12. **npm names**  
    Verified 404 on 2026-11-26: `busca-agentes`, `@busca-agentes/next`, `@busca-agentes/mcp`, `@busca-agentes/core`, `@busca-agentes/indexer`.

13. **Skills over MCP (`io.modelcontextprotocol/skills`)**  
    Spec: https://modelcontextprotocol.io/extensions/skills/overview (SEP-2640; public beta since 2026-11-25). `@modelcontextprotocol/sdk` 1.32.x has `capabilities.extensions` but no `skills/list` / `skills/get`. `@busca-agentes/mcp` 0.3.0 advertises the extension (empty object, so `directoryRead` stays false), registers those two methods with `setRequestHandler`, and serves `skill://add-agent-search-nextjs/SKILL.md` through `resources/read`. Unknown skill URI → JSON-RPC `-32602`. Same markdown lives at `skills/add-agent-search-nextjs/SKILL.md`.

14. **Remote Streamable HTTP MCP**  
    `handleMcpHttpRequest` in `@busca-agentes/mcp` uses `WebStandardStreamableHTTPServerTransport` (stateless JSON). Hosted `apps/api` `POST /mcp` is gated by `BUSCA_REMOTE_MCP=1` (default off). Do not enable in production. Auth is the hosted API Bearer key (`ba_admin_` / `ba_live_`). Rate limit is the existing ~120 req/min anti-abuse cap. stdio remains the supported transport. This is preparation for a ChatGPT plugin / AgentCore / Orthogonal connector, not a live remote server.

15. **Interoperable Context packaging (2026-12-08)**  
    Agent Skill at `skills/add-agent-search-nextjs/` matches [agentskills.io](https://agentskills.io/specification) (`name` = directory, `description` ≤ 1024, optional `license`/`compatibility` only). Install: `npx skills add ilankriger-gmail/busca-agentes --skill add-agent-search-nextjs`. Portable Agent Plugins 1.0: repo-root `plugin.json` + `mcp.json` (stdio `npx -y @busca-agentes/mcp`). Claude Code: `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` with `source: "./"` — not submitted to any directory. Customer AGENTS.md: `docs/AGENTS-snippet.md`.

16. **Query log (2026-12-09)**  
    Hosted `GET|HEAD|QUERY /v1/search` inserts one `query_log` row after the response is produced (never awaited; failures are swallowed). Columns: site, time, path (`/.well-known/search` or `/v1/search`), method, status, user-agent, `client_kind`, optional `agent_identity` (WAG), `x-vercel-ip-country`, latency, truncated-IP hash. The raw query string is not stored. `@busca-agentes/next` hosted mode sends `X-Forwarded-User-Agent` and `X-Busca-Entry-Path: /.well-known/search` so a site that proxies to `/v1/search` is counted once as the original caller. Admin `GET /v1/admin/query-stats` is not a public search parameter.

17. **Workload Authorization Grant (2026-12-09)**  
    Follows [Anthropic's accept-WAG guide](https://platform.claude.com/docs/en/managed-agents/accept-workload-authorization-grants) and [draft-carleton-workload-authz-grant-02](https://datatracker.ietf.org/doc/html/draft-carleton-workload-authz-grant-02). API keys stay valid. WAG is **off** until `BUSCA_WAG_ISSUERS` or `BUSCA_WAG_TRUST` lists customer issuer URLs (Anthropic documents `https://identity.anthropic.com/issuers/…`; we do not invent an id). Metadata at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server` is static. `POST /oauth/token` exchanges a grant for `ba_wag_`. `/v1/search` also accepts the grant JWT as Bearer (shortcut not in the token-exchange diagram). Remote `/mcp` uses the same auth and stays gated by `BUSCA_REMOTE_MCP`. Claude Tag tokens are a different format and are not accepted. Unit tests use local ES256 keys, not a live Anthropic credential.

    Open points from the specs (not invented): replay (`jti`) is required by Anthropic's guide and optional in RFC 7523 / listed as an open issue in the IETF draft — we enforce `jti` on `/oauth/token` only. `nbf` is required by Anthropic, not by the draft's required-claim list; we honor it when present. Mapping an issuer onto one of our `sites` uses `aud_tenant`, `BUSCA_WAG_TRUST`, or `BUSCA_WAG_DEFAULT_SITE_ID` (out of scope for the draft). HMAC/`none` are rejected; only ES256 is accepted (Anthropic's current `alg`).
