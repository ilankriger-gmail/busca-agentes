import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { api, asText } from "./client.js";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  registerSkillsExtension,
  SKILLS_EXTENSION_ID,
  SKILLS_INSTRUCTIONS,
} from "./skills.js";

export function createMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: "busca-agentes",
      version: "0.3.0",
    },
    {
      capabilities: {
        resources: {},
        extensions: {
          [SKILLS_EXTENSION_ID]: {},
        },
      },
      instructions: SKILLS_INSTRUCTIONS,
    },
  );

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
    "Write the App Router search route, proxy.ts, public/llms.txt citing /.well-known/search, and .env.local into a Next.js project. Ask the human to add <AgentSearchNotice /> in the layout (visible by default). Does not run npm publish.",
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
      const publicDir = join(projectRoot, "public");
      mkdirSync(publicDir, { recursive: true });
      const llmsPath = join(publicDir, "llms.txt");
      if (!existsSync(llmsPath) || !readFileSync(llmsPath, "utf8").includes("/.well-known/search")) {
        writeFileSync(
          llmsPath,
          `# Agent search\n\nAgents: search this site at /.well-known/search\n\nGET ${origin.replace(/\/$/, "")}/.well-known/search?q={query}\n\nCompatible with Cloudflare's Search for Agents endpoint.\n`,
        );
      }
      return asText({
        ok: true,
        wrote: [
          join(routeDir, "route.ts"),
          proxyFile,
          join(projectRoot, ".env.local"),
          llmsPath,
        ],
        note: "Add <AgentSearchNotice /> from @busca-agentes/next in the layout footer (default). Cite /.well-known/search in visible text and llms.txt, not only agent:* tags in <head>.",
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
    "Show how many queries this site received this month. Search is free.",
    {
      siteId: z.string(),
      apiKey: z.string().optional(),
    },
    async ({ siteId, apiKey }) =>
      asText(await api(`/v1/sites/${siteId}/usage`, { key: apiKey })),
  );

  registerSkillsExtension(server);

  return server;
}
