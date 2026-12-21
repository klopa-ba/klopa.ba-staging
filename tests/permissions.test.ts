import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migrate, seed } from "../scripts/local-db";

let db: PGlite;
beforeAll(async () => { db = await PGlite.create(); await migrate(db); await seed(db); }, 60_000);
afterAll(() => db.close());

/** Runs one query with the rights of a role, and leaves nothing behind. */
async function as<T>(role: "anon" | "authenticated", query: string) {
  let rows: T[] = [];
  await db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    rows = (await tx.query<T>(query)).rows;
    await tx.rollback();
  });
  return rows;
}

describe("rules for every table, also future ones", () => {
  test("row-level security is on", async () => {
    const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows).toEqual([]);
  });
  test("visitors cannot change anything", async () => {
    const { rows } = await db.query(`select c.relname, p.name from pg_class c, unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p(name)
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege('anon', c.oid, p.name)`);
    expect(rows).toEqual([]);
  });
});

describe.each(["anon", "authenticated"] as const)("shops, seen by %s", (role) => {
  test("the five test shops are visible", async () => expect(await as(role, "select id from branches")).toHaveLength(5));
  test("food groups can be read but not changed", async () => {
    expect((await as(role, "select id from food_types")).length).toBeGreaterThan(10);
    await expect(as(role, "update food_types set active = false")).rejects.toThrow(/permission denied/);
  });
  test("businesses are closed", () => expect(as(role, "select * from businesses")).rejects.toThrow(/permission denied/));
  test("the owner's business is hidden", () => expect(as(role, "select business_id from branches")).rejects.toThrow(/permission denied/));
  test("no writing", () => expect(as(role, "update branches set name = 'X y'")).rejects.toThrow(/permission denied/));
  test("a suspended shop disappears together with its services", async () => {
    await db.exec("update branches set status = 'suspended' where slug = 'soni-han'");
    try {
      expect(await as(role, "select id from branches where slug = 'soni-han'")).toEqual([]);
      expect(await as(role, "select * from branch_services where branch_id = '00000000-0000-4000-8000-000000000103'")).toEqual([]);
      expect(await as(role, "select * from branch_types where branch_id = '00000000-0000-4000-8000-000000000103'")).toEqual([]);
    } finally {
      await db.exec("update branches set status = 'active' where slug = 'soni-han'");
    }
  });
});
