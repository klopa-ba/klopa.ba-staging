import "server-only";
import { existsSync } from "node:fs";
import { Kysely, PGliteDialect, PostgresDialect, sql, type Transaction } from "kysely";
import { onlineConnection } from "./online";
import type { Database } from "./types";

/** One connection for the whole app, also when Next.js reloads the code during development. */
const store = globalThis as unknown as { klopaDb?: Kysely<Database> };

function connect(): Kysely<Database> {
  const url = process.env.DATABASE_URL;
  if (url)
    return new Kysely({ dialect: new PostgresDialect({ pool: async () => new (await import("pg")).Pool({ ...onlineConnection(url), max: 3 }) }) });
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set.");
  if (!existsSync(".local-db")) throw new Error("There is no local database. Run: npm run db");
  return new Kysely({ dialect: new PGliteDialect({ pglite: async () => (await import("@electric-sql/pglite")).PGlite.create(".local-db") }) });
}

/**
 * All rights, no protection by PostgreSQL. Only for sign-in, accounts, new applications, guests without an account and customers
 * (src/server/auth.ts, limits.ts, applications.ts, guest-bookings.ts, guest-orders.ts, access.ts, customer.ts, customer-orders.ts, customer-news.ts, cases.ts, reviews.ts, loyalty.ts, messages.ts, marketing.ts, alerts.ts, suggestions.ts).
 * Everything else uses asVisitor or asMember.
 */
export const systemDb = () => (store.klopaDb ??= connect());

/** True when the app uses the database inside the project, so on our own computers. */
export const isLocalDb = () => !process.env.DATABASE_URL;

/**
 * Reads as a visitor without an account. PostgreSQL itself then hides everything that visitors may not see,
 * even if the query forgets to. Use this instead of a direct connection.
 */
export function asVisitor<T>(work: (db: Transaction<Database>) => Promise<T>): Promise<T> {
  return systemDb().transaction().execute(async (tx) => {
    await sql`set local role anon`.execute(tx);
    return work(tx);
  });
}

/** Reads and changes as a signed-in person. PostgreSQL shows and changes only what this person may. */
export function asMember<T>(userId: string, work: (db: Transaction<Database>) => Promise<T>): Promise<T> {
  return systemDb().transaction().execute(async (tx) => {
    await sql`select set_config('app.user_id', ${userId}, true)`.execute(tx);
    await sql`set local role app_member`.execute(tx);
    return work(tx);
  });
}

/** One step with all rights inside asMember. Check first that the person may do it. */
export async function asSystem<T>(tx: Transaction<Database>, work: () => Promise<T>): Promise<T> {
  await sql`set local role none`.execute(tx);
  const result = await work(); // if this fails, the whole transaction is undone
  await sql`set local role app_member`.execute(tx);
  return result;
}
