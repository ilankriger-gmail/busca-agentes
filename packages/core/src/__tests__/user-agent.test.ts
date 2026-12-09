import { describe, expect, it } from "vitest";
import {
  classifyUserAgent,
  effectiveUserAgent,
  searchEntryPath,
} from "../user-agent.js";

describe("classifyUserAgent", () => {
  it("returns unknown for empty", () => {
    expect(classifyUserAgent(null).kind).toBe("unknown");
    expect(classifyUserAgent("").kind).toBe("unknown");
    expect(classifyUserAgent("   ").kind).toBe("unknown");
  });

  it("classifies known agents", () => {
    expect(classifyUserAgent("Claude-User/1.0").kind).toBe("agent");
    expect(classifyUserAgent("ChatGPT-User/1.0").kind).toBe("agent");
    expect(classifyUserAgent("Perplexity-User/1.0").kind).toBe("agent");
    expect(classifyUserAgent("claude-code/2.0").kind).toBe("agent");
    expect(classifyUserAgent("Mozilla/5.0 Cursor/1.0").kind).toBe("agent");
    expect(classifyUserAgent("codex/0.1").kind).toBe("agent");
    expect(classifyUserAgent("opencode/1.0").kind).toBe("agent");
  });

  it("treats node/undici, python-httpx and curl as agent with a note", () => {
    const node = classifyUserAgent("node");
    expect(node.kind).toBe("agent");
    expect(node.note).toMatch(/node/i);

    const undici = classifyUserAgent("undici");
    expect(undici.kind).toBe("agent");
    expect(undici.note).toMatch(/undici/i);

    const httpx = classifyUserAgent("python-httpx/0.27");
    expect(httpx.kind).toBe("agent");
    expect(httpx.note).toMatch(/httpx/i);

    const curl = classifyUserAgent("curl/8.5.0");
    expect(curl.kind).toBe("agent");
    expect(curl.note).toMatch(/curl/i);
  });

  it("classifies crawlers, including OAI-SearchBot and ClaudeBot", () => {
    expect(classifyUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)").kind).toBe(
      "crawler",
    );
    expect(classifyUserAgent("Mozilla/5.0 (compatible; bingbot/2.0)").kind).toBe(
      "crawler",
    );
    expect(classifyUserAgent("Mozilla/5.0 (compatible; DotBot/1.2)").kind).toBe(
      "crawler",
    );
    expect(classifyUserAgent("MJ12bot/v1.4").kind).toBe("crawler");
    expect(classifyUserAgent("Mozilla/5.0 Applebot/0.1").kind).toBe("crawler");
    expect(classifyUserAgent("Mozilla/5.0 (compatible; AhrefsBot/7.0)").kind).toBe(
      "crawler",
    );
    expect(classifyUserAgent("GPTBot/1.2").kind).toBe("crawler");
    expect(classifyUserAgent("Mozilla/5.0 AppleWebKit/537.36 (compatible; OAI-SearchBot/1.0)").kind).toBe(
      "crawler",
    );
    expect(classifyUserAgent("ClaudeBot/1.0").kind).toBe("crawler");
    expect(classifyUserAgent("PerplexityBot/1.0").kind).toBe("crawler");
  });

  it("does not treat ChatGPT-User as a crawler", () => {
    expect(classifyUserAgent("ChatGPT-User/1.0").kind).toBe("agent");
    expect(classifyUserAgent("Mozilla/5.0 ChatGPT-User").kind).toBe("agent");
  });

  it("classifies browsers without a bot marker", () => {
    expect(
      classifyUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      ).kind,
    ).toBe("browser");
    expect(
      classifyUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      ).kind,
    ).toBe("browser");
    expect(
      classifyUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; rv:132.0) Gecko/20100101 Firefox/132.0",
      ).kind,
    ).toBe("browser");
  });

  it("marks the hosted next proxy as internal", () => {
    expect(classifyUserAgent("busca-agentes-next/0.2.2 (hosted)").kind).toBe(
      "internal",
    );
  });

  it("returns unknown for other strings", () => {
    expect(classifyUserAgent("SomeCustomClient/9").kind).toBe("unknown");
  });
});

describe("effectiveUserAgent", () => {
  it("prefers X-Forwarded-User-Agent over User-Agent", () => {
    const headers = new Headers({
      "user-agent": "undici",
      "x-forwarded-user-agent": "Claude-User/1.0",
    });
    expect(effectiveUserAgent(headers)).toBe("Claude-User/1.0");
  });

  it("falls back to User-Agent", () => {
    const headers = new Headers({ "user-agent": "curl/8.5.0" });
    expect(effectiveUserAgent(headers)).toBe("curl/8.5.0");
  });
});

describe("searchEntryPath", () => {
  it("accepts only the two public search paths", () => {
    expect(
      searchEntryPath(new Headers({ "x-busca-entry-path": "/.well-known/search" })),
    ).toBe("/.well-known/search");
    expect(
      searchEntryPath(new Headers({ "x-busca-entry-path": "/v1/search" })),
    ).toBe("/v1/search");
    expect(
      searchEntryPath(new Headers({ "x-busca-entry-path": "/secret" })),
    ).toBe("/v1/search");
  });
});
