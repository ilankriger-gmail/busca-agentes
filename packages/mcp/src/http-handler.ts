import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "./server.js";

/**
 * Stateless Streamable HTTP handler (JSON responses) for serverless hosts.
 * Each request gets its own MCP server + transport. No sessions.
 *
 * Used by the hosted API `/mcp` route when `BUSCA_REMOTE_MCP=1`. The Node
 * `http.ts` entry still binds 127.0.0.1 for local `start:http`.
 */
export async function handleMcpHttpRequest(request: Request): Promise<Response> {
  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}
