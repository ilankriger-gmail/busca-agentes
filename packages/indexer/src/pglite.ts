import { mkdirSync } from "node:fs";
import type { Db } from "./db.js";
import { applySchema } from "./db.js";

export interface PgliteHandle {
  db: Db;
  close(): Promise<void>;
}

/**
 * Local Postgres (WASM) with pgvector. Used for tests, the demo, and the
 * hosted API when DATABASE_URL is unset.
 */
export async function createPgliteDb(options?: {
  dataDir?: string;
}): Promise<PgliteHandle> {
  const { PGlite } = await import("@electric-sql/pglite");
  const vectorMod = await import("@electric-sql/pglite/vector");
  if (options?.dataDir) {
    mkdirSync(options.dataDir, { recursive: true });
  }
  const pg = new PGlite({
    dataDir: options?.dataDir,
    extensions: { vector: vectorMod.vector },
  });
  await pg.waitReady;
  await pg.exec("CREATE EXTENSION IF NOT EXISTS vector;");

  const db: Db = {
    async exec(sql: string) {
      await pg.exec(sql);
    },
    async query<T>(sql: string, params: unknown[] = []) {
      const result = await pg.query<T>(sql, params);
      return result.rows;
    },
  };

  await applySchema(db);
  return {
    db,
    async close() {
      await pg.close();
    },
  };
}
