import { init } from "./init.js";

const args = process.argv.slice(2);
const command = args[0] ?? "help";

function flag(name: string): string | undefined {
  const idx = args.indexOf(`--${name}`);
  if (idx >= 0) return args[idx + 1];
  const prefixed = args.find((a) => a.startsWith(`--${name}=`));
  return prefixed?.slice(name.length + 3);
}

function boolFlag(name: string): boolean {
  return args.includes(`--${name}`);
}

async function main() {
  if (command === "init") {
    const result = await init({
      apiUrl: flag("api-url"),
      origin: flag("origin"),
      email: flag("email"),
      skipInstall: boolFlag("skip-install"),
      skipRegister: boolFlag("skip-register"),
      visibleNotice: !boolFlag("no-visible-notice"),
    });
    console.log(
      JSON.stringify(
        {
          ok: true,
          command: "init",
          siteId: result.siteId,
          origin: result.origin,
          wrote: result.wrote,
          next: [
            "Commit the generated route, proxy, and public/llms.txt files.",
            "Confirm agent:* tags appear in the HTML <head> and AgentSearchNotice is visible.",
            "GET /.well-known/search?q=test after the index job finishes.",
          ],
        },
        null,
        2,
      ),
    );
    return;
  }

  if (command === "help" || command === "--help" || command === "-h") {
    console.log(`busca-agentes — install /.well-known/search on a Next.js App Router site (compatible with Cloudflare's Search for Agents endpoint)

Usage:
  npx busca-agentes init [--origin https://example.com] [--api-url https://api.example] [--email you@site.com]
  npx busca-agentes init --skip-install --skip-register

What init does:
  1. Adds @busca-agentes/next
  2. Writes app/.well-known/search/route.ts (GET, HEAD, QUERY)
  3. Writes proxy.ts so QUERY works on Next.js 16
  4. Injects agent:* metadata and <AgentSearchNotice /> (skip with --no-visible-notice)
  5. Writes public/llms.txt citing /.well-known/search
  6. Registers the site on the hosted API and starts indexing
  7. Writes BUSCA_AGENTES_* keys to .env.local
`);
    return;
  }

  console.error(`Unknown command: ${command}. Try npx busca-agentes help`);
  process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
