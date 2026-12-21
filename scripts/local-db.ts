import { readdirSync, readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = "supabase/migrations";

/** Applies the migrations that this local database does not have yet. Used by `npm run db` and by the tests. */
export async function migrate(db: PGlite): Promise<string[]> {
  await db.exec("create schema if not exists local; create table if not exists local.migrations (name text primary key)");
  const done = new Set((await db.query<{ name: string }>("select name from local.migrations")).rows.map((r) => r.name));
  if (!done.size) await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  const todo = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql") && !done.has(f)).sort();
  for (const name of todo)
    await db.transaction(async (tx) => {
      await tx.exec(readFileSync(`${MIGRATIONS}/${name}`, "utf8"));
      await tx.query("insert into local.migrations values ($1)", [name]);
    });
  return todo;
}

const run = (db: PGlite, file: string) => db.exec(readFileSync(`supabase/${file}`, "utf8"));
export const seedMenus = (db: PGlite) => run(db, "seed-menus.sql");
export async function seed(db: PGlite) {
  await run(db, "seed.sql");
  await seedMenus(db);
}
