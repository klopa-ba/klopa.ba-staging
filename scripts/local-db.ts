import { readdirSync, readFileSync } from "node:fs";

const MIGRATIONS = "supabase/migrations";

/** What the scripts need from a database. PGlite has it. scripts/online.ts makes it for the online one. */
export type Db = {
  exec(sql: string): Promise<unknown>;
  query<T>(sql: string, values?: unknown[]): Promise<{ rows: T[] }>;
};

/** One step: everything or nothing. */
export async function together<T>(db: Db, work: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    const result = await work();
    await db.exec("commit");
    return result;
  } catch (error) {
    await db.exec("rollback");
    throw error;
  }
}

/** Applies the migrations that this database does not have yet. `list` is the schema that remembers them. */
export async function applyMigrations(db: Db, list: "local" | "setup", first?: () => Promise<unknown>): Promise<string[]> {
  await db.exec(`create schema if not exists ${list}; create table if not exists ${list}.migrations (name text primary key)`);
  const done = new Set((await db.query<{ name: string }>(`select name from ${list}.migrations`)).rows.map((r) => r.name));
  if (!done.size) await first?.();
  const todo = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql") && !done.has(f)).sort();
  for (const name of todo) {
    await db.exec(readFileSync(`${MIGRATIONS}/${name}`, "utf8"));
    await db.query(`insert into ${list}.migrations values ($1)`, [name]);
  }
  return todo;
}

/** The database on our own computers and in the tests. Supabase already has the roles from supabase/local. */
export const migrate = (db: Db) => together(db, () => applyMigrations(db, "local", () => db.exec(readFileSync("supabase/local/roles.sql", "utf8"))));

const run = (db: Db, file: string) => db.exec(readFileSync(`supabase/${file}`, "utf8"));
export const seedMenus = (db: Db) => run(db, "seed-menus.sql");
/** Also for a database from phase 2, which has the test shops but no tables. */
export const seedTables = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'bistro-park' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from shop_tables)")).rows.length;
  if (missing) await run(db, "seed-tables.sql");
};
/** Also for a database from phase 3, which has the tables but no sizes, extras and orders. */
export const seedOrders = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from option_groups) and not exists (select 1 from orders)")).rows.length;
  if (missing) await run(db, "seed-orders.sql");
};
/** Also for a database from phase 5, which has no zones. */
export const seedDelivery = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from delivery_maps) and not exists (select 1 from delivery_zones)")).rows.length;
  if (missing) await run(db, "seed-delivery.sql");
};
/** Also for a database from phase 6, where nobody pays for anything. */
export const seedBilling = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from subscription_lines where branch_id::text like '00000000-0000-4000-8000-%')")).rows.length;
  if (missing) await run(db, "seed-billing.sql");
};
/** Also for a database from phase 7, which has invented orders but no reviews. */
export const seedReviews = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from reviews)")).rows.length;
  if (missing) await run(db, "seed-reviews.sql");
};
/** Also for a database from part 1 of phase 8, which has no promo codes. The message stays when a shop deletes all its codes, so they do not come back. */
export const seedCodes = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from promo_codes) and not exists (select 1 from shop_notices)")).rows.length;
  if (missing) await run(db, "seed-codes.sql");
};
/** Also for a database from part 2 of phase 8, which has no loyalty cards. Nobody can delete the rules of a shop, so they do not come back. */
export const seedLoyalty = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from loyalty_rules) and not exists (select 1 from loyalty_cards)")).rows.length;
  if (missing) await run(db, "seed-loyalty.sql");
};
/** Also for a database from part 3 of phase 8, which has no older orders. Orders are never deleted, so they do not come twice. Not part of `seed`, because most tests count orders. */
export const seedReports = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from orders where number <= 1000)")).rows.length;
  if (missing) await run(db, "seed-reports.sql");
  return missing > 0;
};
/** Also for a database from part 4 of phase 8, where nobody has messages. A shop that used all of them keeps its row, so they do not come back. */
export const seedMessages = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from message_stock)")).rows.length;
  if (missing) await run(db, "seed-messages.sql");
};
/** Also for a database from part 5 of phase 8, which has no places on the home page. Campaigns are never deleted, so they do not come back. */
export const seedMarketing = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from branches where slug = 'pizzeria-roma' and id::text like '00000000-0000-4000-8000-%') and not exists (select 1 from ad_campaigns)")).rows.length;
  if (missing) await run(db, "seed-marketing.sql");
};
/** A shop that the owners sent on 28 December 2026. Not part of `seed`, because most tests count the first 5 shops. A shop is never deleted, so it does not come back. */
export const seedKasika = async (db: Db) => {
  const missing = (await db.query("select 1 where exists (select 1 from businesses where id = '00000000-0000-4000-8000-000000000001') and not exists (select 1 from branches where slug = 'zlatna-kasika')")).rows.length;
  if (missing) await run(db, "seed-zlatna-kasika.sql");
  return missing > 0;
};
export async function seed(db: Db) {
  await run(db, "seed.sql");
  await seedMenus(db);
  await seedTables(db);
  await seedOrders(db);
  await seedDelivery(db);
  await seedBilling(db);
  await seedReviews(db);
  await seedCodes(db);
  await seedLoyalty(db);
  await seedMessages(db);
  await seedMarketing(db);
}
