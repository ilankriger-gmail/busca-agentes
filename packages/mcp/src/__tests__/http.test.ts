import { afterAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import { handleMcpHttpRequest } from "../http-handler.js";
import {
  ADD_AGENT_SEARCH_SKILL_NAME,
  ADD_AGENT_SEARCH_SKILL_URI,
  SKILLS_EXTENSION_ID,
} from "../skills.js";

const ListSkillsResultSchema = z
  .object({
    resultType: z.literal("complete"),
    skills: z.array(
      z.object({
        uri: z.string(),
        frontmatter: z
          .object({
            name: z.string(),
            description: z.string(),
          })
          .passthrough(),
        resources: z.union([
          z.literal("dynamic"),
          z.array(
            z.object({
              uri: z.string(),
              digest: z.string(),
              size: z.number(),
            }),
          ),
        ]),
      }),
    ),
    ttlMs: z.number(),
    cacheScope: z.string(),
  })
  .passthrough();

const MCP_URL = new URL("http://127.0.0.1/mcp");

const testFetch: typeof fetch = async (input, init) => {
  const request =
    input instanceof Request
      ? new Request(input, init)
      : new Request(typeof input === "string" ? input : input.toString(), init);
  return handleMcpHttpRequest(request);
};

describe("Streamable HTTP MCP", () => {
  const closers: Array<{ close: () => Promise<void> }> = [];

  afterAll(async () => {
    await Promise.all(closers.map((c) => c.close().catch(() => undefined)));
  });

  it("lists tools and skills over a test MCP client", async () => {
    const transport = new StreamableHTTPClientTransport(MCP_URL, {
      fetch: testFetch,
    });
    const client = new Client({ name: "http-test", version: "0.0.0" });
    await client.connect(transport);
    closers.push(client, transport);

    const caps = client.getServerCapabilities();
    expect(caps?.tools).toBeDefined();
    expect(caps?.resources).toBeDefined();
    expect(caps?.extensions?.[SKILLS_EXTENSION_ID]).toEqual({});

    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name)).toEqual([
      "create_account",
      "register_site",
      "install_nextjs",
      "index_site",
      "get_usage",
    ]);

    const listed = ListSkillsResultSchema.parse(
      await client.request(
        { method: "skills/list", params: {} } as never,
        ListSkillsResultSchema,
      ),
    );
    expect(listed.resultType).toBe("complete");
    expect(listed.skills[0]?.uri).toBe(ADD_AGENT_SEARCH_SKILL_URI);
    expect(listed.skills[0]?.frontmatter.name).toBe(ADD_AGENT_SEARCH_SKILL_NAME);
  });
});
