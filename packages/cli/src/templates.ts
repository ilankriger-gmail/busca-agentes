export function routeTemplate(): string {
  return `import { createSearchHandlers } from "@busca-agentes/next";

export const { GET, HEAD, QUERY, OPTIONS } = createSearchHandlers();
`;
}

export function proxyTemplate(): string {
  return `import { createAgentSearchProxy } from "@busca-agentes/next";

const agentSearch = createAgentSearchProxy();

export async function proxy(request: Request) {
  const response = await agentSearch(request);
  return response;
}

export const config = {
  matcher: "/.well-known/search",
};
`;
}

export function envTemplate(values: {
  apiUrl: string;
  apiKey: string;
  siteId: string;
  origin: string;
}): string {
  return `BUSCA_AGENTES_API_URL=${values.apiUrl}
BUSCA_AGENTES_API_KEY=${values.apiKey}
BUSCA_AGENTES_SITE_ID=${values.siteId}
BUSCA_AGENTES_SITE_ORIGIN=${values.origin}
BUSCA_AGENTES_MODE=hosted
`;
}

export function layoutMetadataSnippet(origin: string): string {
  return `import { agentSearchMetadata, AgentSearchNotice } from "@busca-agentes/next";

const agent = agentSearchMetadata({
  origin: ${JSON.stringify(origin)},
});
`;
}

export function llmsTxtTemplate(origin: string): string {
  const host = origin.replace(/\/$/, "");
  return `# Agent search

Agents: search this site at /.well-known/search

GET ${host}/.well-known/search?q={query}

Compatible with Cloudflare's Search for Agents endpoint.
`;
}
