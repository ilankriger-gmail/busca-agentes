import { agentDiscovery, type AgentDiscovery } from "@busca-agentes/core";

export interface AgentSearchMetadataInput {
  origin: string;
  documentation?: string;
  instructions?: string;
}

/**
 * Next.js Metadata `other` map. Renders as:
 *   <meta name="agent:instructions" content="...">
 *   <meta name="agent:endpoint" content="https://example.com/.well-known/search?q={query}">
 *   <meta name="agent:method" content="GET">
 *   <meta name="agent:documentation" content="...">
 */
export function agentSearchMetadata(input: AgentSearchMetadataInput): {
  other: Record<string, string>;
} {
  const discovery = agentDiscovery(input);
  return {
    other: {
      "agent:instructions": discovery.instructions,
      "agent:endpoint": discovery.endpoint,
      "agent:method": discovery.method,
      "agent:documentation": discovery.documentation,
    },
  };
}

export function agentSearchDiscovery(
  input: AgentSearchMetadataInput,
): AgentDiscovery {
  return agentDiscovery(input);
}
