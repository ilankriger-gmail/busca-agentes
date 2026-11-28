import { SEARCH_PATH } from "@busca-agentes/core";
import { AGENT_SEARCH_NOTICE_TEXT } from "./notice-text.js";

/**
 * llms.txt body that cites the public search endpoint in visible text.
 */
export function agentSearchLlmsTxt(origin: string): string {
  const host = origin.replace(/\/$/, "");
  return `# Agent search

${AGENT_SEARCH_NOTICE_TEXT}

GET ${host}${SEARCH_PATH}?q={query}

Compatible with Cloudflare's Search for Agents endpoint.
`;
}
