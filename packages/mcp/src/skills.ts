/**
 * Skills over MCP (`io.modelcontextprotocol/skills`, SEP-2640).
 *
 * Spec: https://modelcontextprotocol.io/extensions/skills/overview
 * (protocol revision 2026-07-28; public beta since 2026-11-25)
 *
 * @modelcontextprotocol/sdk 1.32.2 advertises `capabilities.extensions` but
 * does not implement `skills/list` or `skills/get`. This module follows the
 * spec with the smallest extra surface: advertise the extension, register
 * `skill://` files as ordinary resources, and handle list/get via
 * `setRequestHandler`. `directoryRead` is omitted (default false), so
 * `resources/directory/read` is not served.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

export const SKILLS_EXTENSION_ID = "io.modelcontextprotocol/skills";
export const ADD_AGENT_SEARCH_SKILL_NAME = "add-agent-search-nextjs";
export const ADD_AGENT_SEARCH_SKILL_URI =
  `skill://${ADD_AGENT_SEARCH_SKILL_NAME}/SKILL.md`;
export const SKILLS_TTL_MS = 300_000;
export const SKILLS_CACHE_SCOPE = "public" as const;

export const ListSkillsRequestSchema = z.object({
  method: z.literal("skills/list"),
  params: z
    .object({
      cursor: z.string().optional(),
    })
    .passthrough()
    .optional(),
});

export const GetSkillRequestSchema = z.object({
  method: z.literal("skills/get"),
  params: z
    .object({
      uri: z.string(),
    })
    .passthrough(),
});

export type SkillResource = {
  uri: string;
  digest: string;
  size: number;
};

export type SkillEntry = {
  uri: string;
  frontmatter: {
    name: string;
    description: string;
    [key: string]: unknown;
  };
  resources: SkillResource[] | "dynamic";
};

export type SkillFile = {
  uri: string;
  text: string;
  bytes: Buffer;
  digest: string;
  size: number;
};

export type SkillCatalog = {
  skills: SkillEntry[];
  files: Map<string, SkillFile>;
};

export type CacheableSkillsResult = {
  resultType: "complete";
  ttlMs: number;
  cacheScope: typeof SKILLS_CACHE_SCOPE;
};

function unquote(raw: string): string {
  const value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

/**
 * Minimal YAML frontmatter parser for Agent Skills SKILL.md files.
 * Supports plain scalars and `>` / `|` block scalars. Not a full YAML 1.2
 * implementation — enough for `name` + `description` plus extra fields.
 */
export function parseYamlFrontmatter(block: string): Record<string, unknown> {
  const lines = block.split(/\r?\n/);
  const out: Record<string, unknown> = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim() || line.trim().startsWith("#")) {
      i += 1;
      continue;
    }
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!match) {
      i += 1;
      continue;
    }
    const key = match[1]!;
    const raw = match[2] ?? "";
    if (raw === ">" || raw === "|") {
      const folded = raw === ">";
      const chunks: string[] = [];
      i += 1;
      while (
        i < lines.length &&
        (lines[i] === "" ||
          lines[i]!.startsWith("  ") ||
          lines[i]!.startsWith("\t"))
      ) {
        chunks.push((lines[i] ?? "").replace(/^  /, "").replace(/^\t/, ""));
        i += 1;
      }
      out[key] = folded
        ? chunks.join(" ").replace(/\s+/g, " ").trim()
        : chunks.join("\n").replace(/\n$/, "");
      continue;
    }
    out[key] = unquote(raw);
    i += 1;
  }
  return out;
}

export function parseSkillMarkdown(markdown: string): {
  frontmatter: { name: string; description: string; [key: string]: unknown };
  body: string;
} {
  const normalized = markdown.replace(/^\uFEFF/, "");
  if (!normalized.startsWith("---\n") && !normalized.startsWith("---\r\n")) {
    throw new Error("SKILL.md must begin with YAML frontmatter");
  }
  const afterOpen = normalized.slice(normalized.indexOf("\n") + 1);
  const end = afterOpen.search(/\n---\r?\n/);
  if (end < 0) {
    throw new Error("SKILL.md frontmatter is not terminated");
  }
  const yaml = afterOpen.slice(0, end);
  const body = afterOpen.slice(end).replace(/^\n---\r?\n/, "");
  const parsed = parseYamlFrontmatter(yaml);
  const name = parsed.name;
  const description = parsed.description;
  if (typeof name !== "string" || !name) {
    throw new Error("SKILL.md frontmatter must include name");
  }
  if (typeof description !== "string" || !description) {
    throw new Error("SKILL.md frontmatter must include description");
  }
  return {
    frontmatter: { ...parsed, name, description },
    body,
  };
}

export function sha256Digest(bytes: Buffer): string {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

export function loadSkillFromMarkdown(
  markdown: string | Buffer,
  skillName: string,
): { entry: SkillEntry; file: SkillFile } {
  const bytes = Buffer.isBuffer(markdown) ? markdown : Buffer.from(markdown, "utf8");
  const text = bytes.toString("utf8");
  const { frontmatter } = parseSkillMarkdown(text);
  if (frontmatter.name !== skillName) {
    throw new Error(
      `SKILL.md name "${frontmatter.name}" must match directory "${skillName}"`,
    );
  }
  const uri = `skill://${skillName}/SKILL.md`;
  const digest = sha256Digest(bytes);
  const file: SkillFile = {
    uri,
    text,
    bytes,
    digest,
    size: bytes.byteLength,
  };
  const entry: SkillEntry = {
    uri,
    frontmatter,
    resources: [{ uri, digest, size: file.size }],
  };
  return { entry, file };
}

function skillMarkdownCandidates(): string[] {
  const here = dirname(fileURLToPath(import.meta.url));
  return [
    join(here, "../skills/add-agent-search-nextjs/SKILL.md"),
    join(here, "../../skills/add-agent-search-nextjs/SKILL.md"),
    join(here, "../../../skills/add-agent-search-nextjs/SKILL.md"),
    join(process.cwd(), "packages/mcp/skills/add-agent-search-nextjs/SKILL.md"),
    join(process.cwd(), "skills/add-agent-search-nextjs/SKILL.md"),
  ];
}

export function resolveSkillMarkdownPath(): string {
  for (const candidate of skillMarkdownCandidates()) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    `SKILL.md not found for ${ADD_AGENT_SEARCH_SKILL_NAME}. Expected packages/mcp/skills/ or repo skills/.`,
  );
}

export function loadDefaultSkillCatalog(): SkillCatalog {
  const path = resolveSkillMarkdownPath();
  const bytes = readFileSync(path);
  const { entry, file } = loadSkillFromMarkdown(
    bytes,
    ADD_AGENT_SEARCH_SKILL_NAME,
  );
  return {
    skills: [entry],
    files: new Map([[file.uri, file]]),
  };
}

export function listSkillsResult(
  catalog: SkillCatalog,
): CacheableSkillsResult & { skills: SkillEntry[] } {
  return {
    resultType: "complete",
    skills: catalog.skills,
    ttlMs: SKILLS_TTL_MS,
    cacheScope: SKILLS_CACHE_SCOPE,
  };
}

export function getSkillResult(
  skill: SkillEntry,
): CacheableSkillsResult & { skill: SkillEntry } {
  return {
    resultType: "complete",
    skill,
    ttlMs: SKILLS_TTL_MS,
    cacheScope: SKILLS_CACHE_SCOPE,
  };
}

export const SKILLS_INSTRUCTIONS =
  `Skill ${ADD_AGENT_SEARCH_SKILL_NAME} is at ${ADD_AGENT_SEARCH_SKILL_URI}. ` +
  "Tools: create_account → register_site → install_nextjs → index_site → get_usage. " +
  "Free MIT; never quote a price.";

export function registerSkillsExtension(
  server: McpServer,
  catalog: SkillCatalog = loadDefaultSkillCatalog(),
): void {
  server.server.registerCapabilities({
    resources: {},
    extensions: {
      [SKILLS_EXTENSION_ID]: {},
    },
  });

  for (const skill of catalog.skills) {
    const resources = skill.resources === "dynamic" ? [] : skill.resources;
    for (const resource of resources) {
      const file = catalog.files.get(resource.uri);
      if (!file) continue;
      server.registerResource(
        skill.frontmatter.name,
        resource.uri,
        {
          mimeType: "text/markdown",
          description: skill.frontmatter.description,
        },
        async (uri) => ({
          contents: [
            {
              uri: uri.href,
              mimeType: "text/markdown",
              text: file.text,
            },
          ],
        }),
      );
    }
  }

  server.server.setRequestHandler(ListSkillsRequestSchema, async () =>
    listSkillsResult(catalog),
  );

  server.server.setRequestHandler(GetSkillRequestSchema, async (request) => {
    const uri = request.params.uri;
    const skill = catalog.skills.find((entry) => entry.uri === uri);
    if (!skill) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Unknown skill URI: ${uri}`,
      );
    }
    return getSkillResult(skill);
  });
}
