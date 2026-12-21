import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";

import type { DB } from "./types.generated";

declare global {
  var __financeDb: Kysely<DB> | undefined;
}

function createDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const dialect = new PostgresDialect({
    pool: new Pool({
      connectionString,
      max: 10,
    }),
  });

  return new Kysely<DB>({ dialect });
}

// Reuse a single pool across hot reloads in dev.
export const db = globalThis.__financeDb ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalThis.__financeDb = db;
}

export type { DB } from "./types.generated";
