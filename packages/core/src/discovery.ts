import {
  DEFAULT_DOCUMENTATION,
  DEFAULT_INSTRUCTIONS,
  SEARCH_PATH,
  type AgentDiscovery,
} from "./types.js";

export function agentDiscovery(options: {
  origin: string;
  documentation?: string;
  instructions?: string;
}): AgentDiscovery {
  const origin = options.origin.replace(/\/$/, "");
  return {
    instructions: options.instructions ?? DEFAULT_INSTRUCTIONS,
    endpoint: `${origin}${SEARCH_PATH}?q={query}`,
    method: "GET",
    documentation: options.documentation ?? DEFAULT_DOCUMENTATION,
  };
}

export function agentMetaTags(discovery: AgentDiscovery): string {
  return [
    `<meta name="agent:instructions" content="${escapeAttr(discovery.instructions)}" />`,
    `<meta name="agent:endpoint" content="${escapeAttr(discovery.endpoint)}" />`,
    `<meta name="agent:method" content="${escapeAttr(discovery.method)}" />`,
    `<meta name="agent:documentation" content="${escapeAttr(discovery.documentation)}" />`,
  ].join("\n");
}

export function agentYamlFrontMatter(discovery: AgentDiscovery): string {
  return [
    "---",
    "agent:",
    `  instructions: ${JSON.stringify(discovery.instructions)}`,
    `  endpoint: ${JSON.stringify(discovery.endpoint)}`,
    `  method: ${JSON.stringify(discovery.method)}`,
    `  documentation: ${JSON.stringify(discovery.documentation)}`,
    "---",
    "",
  ].join("\n");
}

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
