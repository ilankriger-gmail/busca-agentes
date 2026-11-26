import type { Db } from "./db.js";
import { applySchema } from "./db.js";

export async function createNeonDb(
  databaseUrl: string,
  options?: { migrate?: boolean },
): Promise<Db> {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(databaseUrl);
  const db: Db = {
    async exec(text: string) {
      await sql.query(text, []);
    },
    async query<T>(text: string, params: unknown[] = []) {
      const rows = await sql.query(text, params as never[]);
      return rows as T[];
    },
  };
  if (options?.migrate !== false) {
    await applySchema(db);
  }
  return db;
}

export async function createDatabaseFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ db: Db; kind: "neon" | "pglite"; close?: () => Promise<void> }> {
  const url = env.DATABASE_URL;
  if (url && /postgres(ql)?:\/\//.test(url) && !url.includes("pglite")) {
    return { db: await createNeonDb(url), kind: "neon" };
  }
  const { createPgliteDb } = await import("./pglite.js");
  const handle = await createPgliteDb({
    dataDir: env.PGLITE_DATA_DIR ?? ".data/pglite",
  });
  return { db: handle.db, kind: "pglite", close: handle.close };
}
