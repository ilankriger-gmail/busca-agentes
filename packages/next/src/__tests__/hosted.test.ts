import { describe, expect, it } from "vitest";
import { SEARCH_PATH } from "@busca-agentes/core";
import {
  HOSTED_UA,
  createHostedSearchBackend,
  hostedSearchHeaders,
} from "../hosted.js";

describe("hostedSearchHeaders", () => {
  it("forwards the original User-Agent and marks the well-known path", () => {
    const headers = hostedSearchHeaders({
      apiKey: "ba_live_test",
      incoming: new Headers({ "user-agent": "Claude-User/1.0" }),
    });
    expect(headers.get("authorization")).toBe("Bearer ba_live_test");
    expect(headers.get("user-agent")).toBe(HOSTED_UA);
    expect(headers.get("x-forwarded-user-agent")).toBe("Claude-User/1.0");
    expect(headers.get("x-busca-entry-path")).toBe(SEARCH_PATH);
  });

  it("keeps an already-forwarded UA (no double hop overwrite)", () => {
    const headers = hostedSearchHeaders({
      apiKey: "ba_live_test",
      incoming: new Headers({
        "user-agent": "undici",
        "x-forwarded-user-agent": "ChatGPT-User/1.0",
      }),
    });
    expect(headers.get("x-forwarded-user-agent")).toBe("ChatGPT-User/1.0");
  });

  it("copies x-vercel-ip-country when present", () => {
    const headers = hostedSearchHeaders({
      apiKey: "k",
      incoming: new Headers({ "x-vercel-ip-country": "BR" }),
    });
    expect(headers.get("x-vercel-ip-country")).toBe("BR");
  });
});

describe("createHostedSearchBackend", () => {
  it("sends the forwarded UA on /v1/search so the API logs once", async () => {
    const seen: string[] = [];
    const backend = createHostedSearchBackend({
      apiUrl: "https://api.example",
      apiKey: "ba_live_x",
      incoming: new Request("https://site.example/.well-known/search?q=cafe", {
        headers: { "user-agent": "Perplexity-User/1.0" },
      }),
      fetch: async (input, init) => {
        const req = new Request(input, init);
        seen.push(new URL(req.url).pathname);
        expect(req.headers.get("x-forwarded-user-agent")).toBe(
          "Perplexity-User/1.0",
        );
        expect(req.headers.get("user-agent")).toBe(HOSTED_UA);
        expect(req.headers.get("x-busca-entry-path")).toBe(SEARCH_PATH);
        return Response.json({ hits: [] });
      },
    });
    await backend.search("cafe", { limit: 10, threshold: 0.4 });
    expect(seen).toEqual(["/v1/search"]);
  });
});
