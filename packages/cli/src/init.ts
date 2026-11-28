import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  envTemplate,
  llmsTxtTemplate,
  proxyTemplate,
  routeTemplate,
} from "./templates.js";

export interface InitOptions {
  cwd?: string;
  apiUrl?: string;
  origin?: string;
  email?: string;
  skipInstall?: boolean;
  skipRegister?: boolean;
  visibleNotice?: boolean;
}

function detectPackageManager(cwd: string): "pnpm" | "npm" | "yarn" | "bun" {
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(cwd, "yarn.lock"))) return "yarn";
  if (existsSync(join(cwd, "bun.lockb")) || existsSync(join(cwd, "bun.lock")))
    return "bun";
  return "npm";
}

function findAppDir(cwd: string): string {
  if (existsSync(join(cwd, "src", "app"))) return join(cwd, "src", "app");
  if (existsSync(join(cwd, "app"))) return join(cwd, "app");
  throw new Error(
    "No Next.js App Router directory found (expected app/ or src/app/).",
  );
}

function upsertEnv(cwd: string, block: string) {
  const path = join(cwd, ".env.local");
  if (!existsSync(path)) {
    writeFileSync(path, block);
    return;
  }
  const current = readFileSync(path, "utf8");
  if (current.includes("BUSCA_AGENTES_API_KEY=")) {
    const next = current
      .split("\n")
      .filter((line) => !line.startsWith("BUSCA_AGENTES_"))
      .join("\n")
      .replace(/\n+$/, "\n");
    writeFileSync(path, `${next}\n${block}`);
    return;
  }
  appendFileSync(path, `\n${block}`);
}

function patchLayout(
  layoutPath: string,
  origin: string,
  visibleNotice: boolean,
) {
  if (!existsSync(layoutPath)) return false;
  let src = readFileSync(layoutPath, "utf8");
  if (!src.includes("agentSearchMetadata")) {
    if (!src.includes('from "@busca-agentes/next"')) {
      src = `import { agentSearchMetadata, AgentSearchNotice } from "@busca-agentes/next";\n${src}`;
    }
    if (src.includes("export const metadata")) {
      src = src.replace(
        /export const metadata(?:\s*:\s*[^=]+)?\s*=\s*\{/,
        `const agent = agentSearchMetadata({ origin: ${JSON.stringify(origin)} });\n\nexport const metadata = {\n  ...agent,`,
      );
    } else {
      src += `\nconst agent = agentSearchMetadata({ origin: ${JSON.stringify(origin)} });\nexport const metadata = { ...agent };\n`;
    }
  } else if (
    visibleNotice &&
    src.includes("agentSearchMetadata") &&
    !src.includes("AgentSearchNotice")
  ) {
    src = src.replace(
      /import \{([^}]+)\} from ["']@busca-agentes\/next["']/,
      (_m, inner: string) =>
        `import { ${inner.replace(/\s+/g, " ").trim().replace(/,$/, "")}, AgentSearchNotice } from "@busca-agentes/next"`,
    );
  }
  if (
    visibleNotice &&
    src.includes("AgentSearchNotice") &&
    !src.includes("<AgentSearchNotice")
  ) {
    if (src.includes("{children}")) {
      src = src.replace(
        "{children}",
        "{children}\n        <AgentSearchNotice />",
      );
    }
  }
  writeFileSync(layoutPath, src);
  return true;
}

function upsertLlmsTxt(cwd: string, origin: string): string {
  const publicDir = join(cwd, "public");
  mkdirSync(publicDir, { recursive: true });
  const path = join(publicDir, "llms.txt");
  const block = llmsTxtTemplate(origin);
  if (!existsSync(path)) {
    writeFileSync(path, block);
    return path;
  }
  const current = readFileSync(path, "utf8");
  if (current.includes("/.well-known/search")) return path;
  writeFileSync(path, `${block}\n${current}`);
  return path;
}

export async function init(options: InitOptions = {}): Promise<{
  siteId: string;
  apiKey: string;
  origin: string;
  wrote: string[];
}> {
  const cwd = options.cwd ?? process.cwd();
  const pkgPath = join(cwd, "package.json");
  if (!existsSync(pkgPath)) {
    throw new Error("Run this command from a Next.js project (package.json missing).");
  }
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
    dependencies?: Record<string, string>;
  };
  if (!pkg.dependencies?.next && !options.skipInstall) {
    console.warn("warning: next is not in dependencies; continuing anyway");
  }

  const wrote: string[] = [];
  const appDir = findAppDir(cwd);
  const routeDir = join(appDir, ".well-known", "search");
  mkdirSync(routeDir, { recursive: true });
  const routePath = join(routeDir, "route.ts");
  writeFileSync(routePath, routeTemplate());
  wrote.push(routePath);

  const proxyPath = join(cwd, "src", "app") === dirname(appDir)
    ? join(cwd, "src", "proxy.ts")
    : join(cwd, "proxy.ts");
  if (!existsSync(proxyPath)) {
    writeFileSync(proxyPath, proxyTemplate());
    wrote.push(proxyPath);
  }

  const origin =
    options.origin ??
    process.env.BUSCA_AGENTES_SITE_ORIGIN ??
    "http://localhost:3000";

  const layoutPath = existsSync(join(appDir, "layout.tsx"))
    ? join(appDir, "layout.tsx")
    : join(appDir, "layout.ts");
  const visibleNotice = options.visibleNotice !== false;
  patchLayout(layoutPath, origin, visibleNotice);

  if (!options.skipInstall) {
    const pm = detectPackageManager(cwd);
    const args =
      pm === "npm"
        ? ["install", "@busca-agentes/next"]
        : pm === "yarn"
          ? ["add", "@busca-agentes/next"]
          : pm === "bun"
            ? ["add", "@busca-agentes/next"]
            : ["add", "@busca-agentes/next"];
    const result = spawnSync(pm, args, { cwd, stdio: "inherit" });
    if (result.status !== 0) {
      throw new Error(`${pm} ${args.join(" ")} failed`);
    }
  }

  const apiUrl = (
    options.apiUrl ??
    process.env.BUSCA_AGENTES_API_URL ??
    "https://api.busca-agentes.com"
  ).replace(/\/$/, "");

  let siteId = "local";
  let apiKey = process.env.BUSCA_AGENTES_API_KEY ?? "ba_local_dev";

  if (!options.skipRegister) {
    const email =
      options.email ??
      process.env.BUSCA_AGENTES_EMAIL ??
      "owner@localhost";
    try {
      const accountRes = await fetch(`${apiUrl}/v1/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (accountRes.ok) {
        const account = (await accountRes.json()) as {
          adminKey: string;
        };
        const siteRes = await fetch(`${apiUrl}/v1/sites`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${account.adminKey}`,
          },
          body: JSON.stringify({ origin, sitemapUrl: `${origin}/sitemap.xml` }),
        });
        if (siteRes.ok) {
          const site = (await siteRes.json()) as {
            id: string;
            apiKey: string;
          };
          siteId = site.id;
          apiKey = site.apiKey;
          await fetch(`${apiUrl}/v1/sites/${siteId}/index`, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}` },
          });
        }
      }
    } catch {
      console.warn(
        `warning: could not reach ${apiUrl}. Wrote a local key. Check your network and re-run init, or set BUSCA_AGENTES_API_URL.`,
      );
    }
  }

  upsertEnv(
    cwd,
    envTemplate({ apiUrl, apiKey, siteId, origin }),
  );
  wrote.push(join(cwd, ".env.local"));
  wrote.push(upsertLlmsTxt(cwd, origin));

  return { siteId, apiKey, origin, wrote };
}
