# Builds the stdio MCP server (@busca-agentes/mcp) from source.
# Starts without secrets; it answers MCP initialize / tools/list on stdin/stdout.
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
ENTRYPOINT ["node", "/app/packages/mcp/dist/stdio.js"]
