export {
  createSearchHandlers,
  resolveBackend,
  type AgentSearchConfig,
  type AgentSearchMode,
  type SearchRouteHandlers,
} from "./handlers.js";
export {
  createHostedSearchBackend,
  hostedSearchHeaders,
  HOSTED_UA,
} from "./hosted.js";
export {
  createAgentSearchProxy,
  agentSearchProxyConfig,
} from "./proxy.js";
export {
  agentSearchMetadata,
  agentSearchDiscovery,
  type AgentSearchMetadataInput,
} from "./metadata.js";
export {
  AgentSearchNotice,
  AgentSearchLayout,
  AGENT_SEARCH_NOTICE_TEXT,
} from "./notice.js";
export { agentSearchLlmsTxt } from "./llms.js";
