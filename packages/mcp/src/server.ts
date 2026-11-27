import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { api, asText } from "./client.js";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "busca-agentes",
    version: "0.1.4",
  });

  server.tool(
    "create_account",
    "Create a Busca para Agentes account and receive an admin key. Store the key; it is shown once.",
    { email: z.string().email() },
    async ({ email }) => asText(await api("/v1/accounts", { method: "POST", body: { email } })),
  );

  server.tool(
    "register_site",
    "Register a public site origin. Returns a site API key used by /.well-known/search.",
    {
      origin: z.string().url(),
      sitemapUrl: z.string().url().optional(),
      adminKey: z.string().optional(),
    },
    async ({ origin, sitemapUrl, adminKey }) =>
      asText(
        await api("/v1/sites", {
          method: "POST",
          key: adminKey,
          body: { origin, sitemapUrl },
        }),
      ),
  );

  server.tool(
    "install_nextjs",
    "Write the App Router search route, proxy.ts, and .env.local into a Next.js project. Does not run npm publish.",
    {
      projectRoot: z.string(),
      origin: z.string().url(),
      apiKey: z.string(),
      siteId: z.string(),
      apiUrl: z.string().url().optional(),
    },
    async ({ projectRoot, origin, apiKey, siteId, apiUrl }) => {
      const appDir = existsSync(join(projectRoot, "src", "app"))
        ? join(projectRoot, "src", "app")
        : join(projectRoot, "app");
      const routeDir = join(appDir, ".well-known", "search");
      mkdirSync(routeDir, { recursive: true });
      writeFileSync(
        join(routeDir, "route.ts"),
        `import { createSearchHandlers } from "@busca-agentes/next";\n\nexport const { GET, HEAD, QUERY, OPTIONS } = createSearchHandlers();\n`,
      );
      const proxyFile = existsSync(join(projectRoot, "src", "app"))
        ? join(projectRoot, "src", "proxy.ts")
        : join(projectRoot, "proxy.ts");
      writeFileSync(
        proxyFile,
        `import { createAgentSearchProxy } from "@busca-agentes/next";\nconst agentSearch = createAgentSearchProxy();\nexport async function proxy(request: Request) {\n  return agentSearch(request);\n}\nexport const config = { matcher: "/.well-known/search" };\n`,
      );
      writeFileSync(
        join(projectRoot, ".env.local"),
        `BUSCA_AGENTES_API_URL=${apiUrl ?? process.env.BUSCA_AGENTES_API_URL ?? "https://api.busca-agentes.com"}\nBUSCA_AGENTES_API_KEY=${apiKey}\nBUSCA_AGENTES_SITE_ID=${siteId}\nBUSCA_AGENTES_SITE_ORIGIN=${origin}\nBUSCA_AGENTES_MODE=hosted\n`,
      );
      return asText({
        ok: true,
        wrote: [
          join(routeDir, "route.ts"),
          proxyFile,
          join(projectRoot, ".env.local"),
        ],
        install: "pnpm add @busca-agentes/next",
      });
    },
  );

  server.tool(
    "index_site",
    "Start (or restart) indexing from the site sitemap.",
    {
      siteId: z.string(),
      apiKey: z.string().optional(),
    },
    async ({ siteId, apiKey }) =>
      asText(
        await api(`/v1/sites/${siteId}/index`, {
          method: "POST",
          key: apiKey,
        }),
      ),
  );

  server.tool(
    "get_usage",
    "Show query usage this month, remaining free allowance, and prepaid credit balance.",
    {
      siteId: z.string(),
      apiKey: z.string().optional(),
    },
    async ({ siteId, apiKey }) =>
      asText(await api(`/v1/sites/${siteId}/usage`, { key: apiKey })),
  );

  server.tool(
    "create_credit_link",
    "Create a one-time payment URL so the human site owner can buy prepaid query credit at US$ 0.75 / 1,000 queries (Stripe Checkout in USD by default). For Brazil, pass method=pix (BRL Pix) or method=mercadopago. Give the URL to the owner; never pay it yourself.",
    {
      method: z.enum(["stripe", "pix", "mercadopago"]).optional(),
      queries: z.number().int().min(1000).default(1000),
      adminKey: z.string().optional(),
    },
    async ({ method, queries, adminKey }) =>
      asText(
        await api("/v1/billing/checkout", {
          method: "POST",
          key: adminKey,
          body: method ? { method, queries } : { queries },
        }),
      ),
  );

  return server;
}
