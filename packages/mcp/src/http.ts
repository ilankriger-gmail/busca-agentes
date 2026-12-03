import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "./server.js";

/**
 * Local Streamable HTTP (127.0.0.1). For the hosted API, use
 * `handleMcpHttpRequest` behind `BUSCA_REMOTE_MCP=1` (off by default).
 */

const port = Number(process.env.MCP_PORT ?? 3939);

const httpServer = createServer(async (req, res) => {
  if (!req.url) {
    res.writeHead(400).end("missing url");
    return;
  }
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" }).end(
      JSON.stringify({ ok: true, transport: "streamable-http" }),
    );
    return;
  }
  if (url.pathname !== "/mcp") {
    res.writeHead(404).end("not found");
    return;
  }

  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
  });
  await server.connect(transport);
  await transport.handleRequest(req, res);
});

httpServer.listen(port, "127.0.0.1", () => {
  process.stderr.write(
    `busca-agentes MCP streamable HTTP on http://127.0.0.1:${port}/mcp\n`,
  );
});
