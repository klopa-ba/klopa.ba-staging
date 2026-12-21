import "server-only";
import { existsSync } from "node:fs";
import { Kysely, PGliteDialect, PostgresDialect, sql, type Transaction } from "kysely";
import type { Database } from "./types";

/** One connection for the whole app, also when Next.js reloads the code during development. */
const store = globalThis as unknown as { klopaDb?: Kysely<Database> };

function connect(): Kysely<Database> {
  const url = process.env.DATABASE_URL;
  if (url)
    return new Kysely({ dialect: new PostgresDialect({ pool: async () => new (await import("pg")).Pool({ connectionString: url, max: 3 }) }) });
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set.");
  if (!existsSync(".local-db")) throw new Error("There is no local database. Run: npm run db");
  return new Kysely({ dialect: new PGliteDialect({ pglite: async () => (await import("@electric-sql/pglite")).PGlite.create(".local-db") }) });
}

/**
 * Reads as a visitor without an account. PostgreSQL itself then hides everything that visitors may not see,
 * even if the query forgets to. Use this instead of a direct connection.
 */
export function asVisitor<T>(work: (db: Transaction<Database>) => Promise<T>): Promise<T> {
  const db = (store.klopaDb ??= connect());
  return db.transaction().execute(async (tx) => {
    await sql`set local role anon`.execute(tx);
    return work(tx);
  });
}
