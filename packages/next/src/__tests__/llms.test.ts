import { describe, expect, it } from "vitest";
import { agentSearchLlmsTxt } from "../llms.js";
import { AGENT_SEARCH_NOTICE_TEXT } from "../notice-text.js";

describe("agentSearchLlmsTxt", () => {
  it("cites the public search endpoint in visible text", () => {
    const body = agentSearchLlmsTxt("https://docs.example.com/");
    expect(body).toContain(AGENT_SEARCH_NOTICE_TEXT);
    expect(body).toContain(
      "GET https://docs.example.com/.well-known/search?q={query}",
    );
    expect(body).toContain(
      "Compatible with Cloudflare's Search for Agents endpoint.",
    );
  });
});
