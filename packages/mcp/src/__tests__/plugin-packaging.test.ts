import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Agent Plugin packaging", () => {
  it("ships a portable Agent Plugins 1.0 manifest and stdio MCP", () => {
    const plugin = JSON.parse(
      readFileSync(join(process.cwd(), "plugin.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(plugin.$schema).toBe(
      "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    );
    expect(plugin.name).toBe("busca-agentes");
    expect(plugin.license).toBe("MIT");
    expect(typeof plugin.description).toBe("string");
    expect(String(plugin.description)).not.toMatch(/standard/i);
    expect(String(plugin.description)).toContain(
      "Cloudflare's Search for Agents endpoint",
    );

    const mcp = JSON.parse(
      readFileSync(join(process.cwd(), "mcp.json"), "utf8"),
    ) as {
      $schema: string;
      mcpServers: Record<string, { type: string; command: string; args: string[] }>;
    };
    expect(mcp.$schema).toBe(
      "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    );
    expect(mcp.mcpServers["busca-agentes"]).toEqual({
      type: "stdio",
      command: "npx",
      args: ["-y", "@busca-agentes/mcp"],
    });
  });

  it("ships a Claude Code plugin + local marketplace without listing it", () => {
    const plugin = JSON.parse(
      readFileSync(join(process.cwd(), ".claude-plugin/plugin.json"), "utf8"),
    ) as {
      name: string;
      mcpServers: Record<string, { command: string; args: string[] }>;
    };
    expect(plugin.name).toBe("busca-agentes");
    expect(plugin.mcpServers["busca-agentes"]).toEqual({
      command: "npx",
      args: ["-y", "@busca-agentes/mcp"],
    });

    const market = JSON.parse(
      readFileSync(join(process.cwd(), ".claude-plugin/marketplace.json"), "utf8"),
    ) as { name: string; plugins: Array<{ name: string; source: string }> };
    expect(market.name).toBe("busca-agentes");
    expect(market.plugins).toEqual([
      expect.objectContaining({ name: "busca-agentes", source: "./" }),
    ]);
  });
});
