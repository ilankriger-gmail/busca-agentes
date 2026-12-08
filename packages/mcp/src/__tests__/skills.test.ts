import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, afterAll } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { createMcpServer } from "../server.js";
import {
  ADD_AGENT_SEARCH_SKILL_NAME,
  ADD_AGENT_SEARCH_SKILL_URI,
  SKILLS_CACHE_SCOPE,
  SKILLS_EXTENSION_ID,
  SKILLS_TTL_MS,
  loadDefaultSkillCatalog,
  parseSkillMarkdown,
  sha256Digest,
} from "../skills.js";

const SkillResourceSchema = z.object({
  uri: z.string(),
  digest: z.string().regex(/^sha256:[0-9a-f]{64}$/),
  size: z.number().int().nonnegative(),
});

const SkillEntrySchema = z.object({
  uri: z.string(),
  frontmatter: z
    .object({
      name: z.string(),
      description: z.string(),
    })
    .passthrough(),
  resources: z.union([z.literal("dynamic"), z.array(SkillResourceSchema)]),
});

const ListSkillsResultSchema = z
  .object({
    resultType: z.literal("complete"),
    skills: z.array(SkillEntrySchema),
    ttlMs: z.number(),
    cacheScope: z.string(),
  })
  .passthrough();

const GetSkillResultSchema = z
  .object({
    resultType: z.literal("complete"),
    skill: SkillEntrySchema,
    ttlMs: z.number(),
    cacheScope: z.string(),
  })
  .passthrough();

const TRIGGERS = [
  "add search for agents",
  "/.well-known/search",
  "make my Next.js site searchable by AI agents",
  "busca para agentes",
  "Cloudflare Search for Agents compatible",
];

async function connectPair() {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer();
  const client = new Client({ name: "skills-test", version: "0.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { client, server };
}

describe("io.modelcontextprotocol/skills", () => {
  const closers: Array<{ close: () => Promise<void> }> = [];

  afterAll(async () => {
    await Promise.all(closers.map((c) => c.close().catch(() => undefined)));
  });

  it("keeps repo and package SKILL.md identical", () => {
    const repo = readFileSync(
      join(process.cwd(), "skills/add-agent-search-nextjs/SKILL.md"),
    );
    const pkg = readFileSync(
      join(process.cwd(), "packages/mcp/skills/add-agent-search-nextjs/SKILL.md"),
    );
    expect(pkg.equals(repo)).toBe(true);
  });

  it("parses name, description, and trigger phrases", () => {
    const markdown = readFileSync(
      join(process.cwd(), "skills/add-agent-search-nextjs/SKILL.md"),
      "utf8",
    );
    const { frontmatter, body } = parseSkillMarkdown(markdown);
    expect(frontmatter.name).toBe(ADD_AGENT_SEARCH_SKILL_NAME);
    for (const phrase of TRIGGERS) {
      expect(frontmatter.description).toContain(phrase);
    }
    expect(body).toContain("create_account");
    expect(body).toContain("register_site");
    expect(body).toContain("install_nextjs");
    expect(body).toContain("index_site");
    expect(body).toContain("get_usage");
    expect(body).toContain("GET {origin}/.well-known/search?q=...");
    expect(body).toMatch(/HTTP \*\*200\*\*|HTTP 200/);
    expect(body).toContain("Cursor / Grok Build");
    expect(body).toContain("Claude Code");
    expect(body).toContain("Codex");
    expect(body.toLowerCase()).not.toMatch(/\$|usd|price is|r\$/);
    expect(frontmatter.description.toLowerCase()).toContain("never quote a price");
    expect(frontmatter.license).toBe("MIT");
    expect(typeof frontmatter.compatibility).toBe("string");
    expect(frontmatter.name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(frontmatter.name.length).toBeGreaterThan(0);
    expect(frontmatter.name.length).toBeLessThanOrEqual(64);
    expect(frontmatter.description.length).toBeGreaterThan(0);
    expect(frontmatter.description.length).toBeLessThanOrEqual(1024);
    const allowed = new Set([
      "name",
      "description",
      "license",
      "compatibility",
      "metadata",
      "allowed-tools",
    ]);
    for (const key of Object.keys(frontmatter)) {
      expect(allowed.has(key)).toBe(true);
    }
  });

  it("announces the skills extension and resources capability", async () => {
    const { client, server } = await connectPair();
    closers.push(client, server);
    const caps = client.getServerCapabilities();
    expect(caps?.resources).toBeDefined();
    expect(caps?.extensions?.[SKILLS_EXTENSION_ID]).toEqual({});
    expect(
      (caps?.extensions?.[SKILLS_EXTENSION_ID] as { directoryRead?: boolean } | undefined)
        ?.directoryRead,
    ).toBeUndefined();
  });

  it("lists the add-agent-search-nextjs skill with digest and cache fields", async () => {
    const { client, server } = await connectPair();
    closers.push(client, server);
    const listed = ListSkillsResultSchema.parse(
      await client.request(
        { method: "skills/list", params: {} } as never,
        ListSkillsResultSchema,
      ),
    );
    expect(listed.resultType).toBe("complete");
    expect(listed.ttlMs).toBe(SKILLS_TTL_MS);
    expect(listed.cacheScope).toBe(SKILLS_CACHE_SCOPE);
    expect(listed.skills).toHaveLength(1);
    const skill = listed.skills[0]!;
    expect(skill.uri).toBe(ADD_AGENT_SEARCH_SKILL_URI);
    expect(skill.frontmatter.name).toBe(ADD_AGENT_SEARCH_SKILL_NAME);
    expect(skill.resources).not.toBe("dynamic");
    const resources = skill.resources as { uri: string; digest: string; size: number }[];
    expect(resources).toHaveLength(1);
    expect(resources[0]!.uri).toBe(ADD_AGENT_SEARCH_SKILL_URI);
    const catalog = loadDefaultSkillCatalog();
    const file = catalog.files.get(ADD_AGENT_SEARCH_SKILL_URI)!;
    expect(resources[0]!.digest).toBe(file.digest);
    expect(resources[0]!.size).toBe(file.size);
    expect(resources[0]!.digest).toBe(sha256Digest(file.bytes));
  });

  it("returns the same entry from skills/get and resources/read", async () => {
    const { client, server } = await connectPair();
    closers.push(client, server);
    const got = GetSkillResultSchema.parse(
      await client.request(
        {
          method: "skills/get",
          params: { uri: ADD_AGENT_SEARCH_SKILL_URI },
        } as never,
        GetSkillResultSchema,
      ),
    );
    expect(got.resultType).toBe("complete");
    expect(got.skill.uri).toBe(ADD_AGENT_SEARCH_SKILL_URI);
    expect(got.ttlMs).toBe(SKILLS_TTL_MS);
    expect(got.cacheScope).toBe(SKILLS_CACHE_SCOPE);

    const read = await client.readResource({ uri: ADD_AGENT_SEARCH_SKILL_URI });
    expect(read.contents).toHaveLength(1);
    const content = read.contents[0]!;
    expect(content.uri).toBe(ADD_AGENT_SEARCH_SKILL_URI);
    expect("text" in content && content.text).toContain("name: add-agent-search-nextjs");
    expect("text" in content && content.text).toContain("create_account");
    expect("mimeType" in content ? content.mimeType : undefined).toBe("text/markdown");
  });

  it("returns JSON-RPC -32602 for an unknown skill URI", async () => {
    const { client, server } = await connectPair();
    closers.push(client, server);
    await expect(
      client.request(
        {
          method: "skills/get",
          params: { uri: "skill://does-not-exist/SKILL.md" },
        } as never,
        GetSkillResultSchema,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.InvalidParams,
    });
  });

  it("still lists the existing tools", async () => {
    const { client, server } = await connectPair();
    closers.push(client, server);
    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name)).toEqual([
      "create_account",
      "register_site",
      "install_nextjs",
      "index_site",
      "get_usage",
    ]);
  });
});
