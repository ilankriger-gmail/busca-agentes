import type { CSSProperties, ReactNode } from "react";
import { AGENT_SEARCH_NOTICE_TEXT } from "./notice-text.js";

export { AGENT_SEARCH_NOTICE_TEXT };

const noticeStyle: CSSProperties = {
  margin: 0,
  padding: "8px 16px",
  fontSize: 12,
  lineHeight: 1.5,
  opacity: 0.7,
  textAlign: "center",
};

/**
 * Discrete visible line so coding agents can find `/.well-known/search`.
 * `agent:*` tags in `<head>` alone are not enough (measured 2026-11-27).
 */
export function AgentSearchNotice({
  href = "/.well-known/search",
}: {
  href?: string;
}): ReactNode {
  return (
    <p data-agent-search-notice="" style={noticeStyle}>
      Agents: search this site at <a href={href}>/.well-known/search</a>
    </p>
  );
}

/**
 * Wrap page content and, by default, emit `AgentSearchNotice` in the footer.
 */
export function AgentSearchLayout({
  children,
  visibleNotice = true,
  href,
}: {
  children: ReactNode;
  visibleNotice?: boolean;
  href?: string;
}): ReactNode {
  return (
    <>
      {children}
      {visibleNotice ? <AgentSearchNotice href={href} /> : null}
    </>
  );
}
