import { describe, expect, it } from "vitest";
import {
  formatSearchMarkdown,
  parseSearchMarkdown,
  normalizeScores,
} from "../markdown.js";
import type { SearchHit } from "../types.js";

const hits: SearchHit[] = [
  {
    source: "docs/artifacts/api/workers-binding/index.md",
    url: "https://example.com/docs/artifacts/api/workers-binding",
    title: "Workers binding",
    content:
      "# Workers binding · Artifacts · Cloudflare Artifacts docs\n\nCall Artifacts from a Worker binding.",
    score: 1,
  },
  {
    source: "docs/artifacts/index.md",
    url: "https://example.com/docs/artifacts",
    title: "Artifacts",
    content:
      "# Artifacts · Cloudflare Artifacts docs\n\nStore, version, and share filesystem artifacts.",
    score: 0.951,
  },
];

describe("formatSearchMarkdown", () => {
  it("matches the Cloudflare Search for Agents result shape", () => {
    const md = formatSearchMarkdown("cloudflare artifacts", hits);
    expect(md.startsWith('# Search results for: "cloudflare artifacts"\n\n')).toBe(
      true,
    );
    expect(md).toContain(
      "## docs/artifacts/api/workers-binding/index.md (score: 1.000)",
    );
    expect(md).toContain("## docs/artifacts/index.md (score: 0.951)");
    expect(md).toContain("\n\n---\n\n");
    expect(md.trimEnd().endsWith("---")).toBe(false);

    const parsed = parseSearchMarkdown(md);
    expect(parsed.query).toBe("cloudflare artifacts");
    expect(parsed.hits).toHaveLength(2);
    expect(parsed.hits[0].score).toBe(1);
    expect(parsed.hits[1].score).toBe(0.951);
    expect(parsed.hits[0].source).toBe(
      "docs/artifacts/api/workers-binding/index.md",
    );
  });

  it("renders an empty result set as a heading only", () => {
    const md = formatSearchMarkdown("no such thing", []);
    expect(md).toBe('# Search results for: "no such thing"\n');
    expect(parseSearchMarkdown(md).hits).toEqual([]);
  });

  it("JSON-escapes quotes in the query", () => {
    const md = formatSearchMarkdown('say "hello"', []);
    expect(md.startsWith('# Search results for: "say \\"hello\\""')).toBe(true);
    expect(parseSearchMarkdown(md).query).toBe('say "hello"');
  });
});

describe("normalizeScores", () => {
  it("scales the top hit to 1.000", () => {
    const out = normalizeScores([
      { ...hits[0], score: 0.5 },
      { ...hits[1], score: 0.25 },
    ]);
    expect(out[0].score).toBe(1);
    expect(out[1].score).toBe(0.5);
  });
});
