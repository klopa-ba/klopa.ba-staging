import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

const [PIZZERIA, PANONIKA, SONI_HAN] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000010${n}`);
let db: PGlite;
let ids: Record<string, string>;
let dishOf: Record<string, string>, categoryOf: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  ids = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username, r.id]));
  const dishes = (await db.query<{ id: string; branch_id: string; category_id: string }>("select id, branch_id, category_id from dishes")).rows;
  dishOf = Object.fromEntries(dishes.map((d) => [d.branch_id, d.id]));
  categoryOf = Object.fromEntries(dishes.map((d) => [d.branch_id, d.category_id]));
}, 60_000);
afterAll(() => db.close());

/** Runs one query as this person (or as a visitor), then undoes it. */
async function as(who: string, query: string, values: unknown[] = []) {
  let result = { rows: [] as Record<string, unknown>[], changed: 0 };
  await db.transaction(async (tx) => {
    if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [ids[who]]);
    await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
    const r = await tx.query<Record<string, unknown>>(query, values);
    result = { rows: r.rows, changed: r.affectedRows ?? 0 };
    await tx.rollback();
  });
  return result;
}

const PRICE = "update dishes set price = 100 where id = $1";
const ADD = "insert into dishes (branch_id, category_id, name_bs, price) values ($1, $2, 'Test', 500)";

describe("menus", () => {
  test.each([["roma.vlasnik", PIZZERIA], ["roma.menadzer", PANONIKA], ["klopa.admin", SONI_HAN]])("%s changes and adds dishes", async (who, shop) => {
    expect((await as(who, PRICE, [dishOf[shop]])).changed).toBe(1);
    expect((await as(who, ADD, [shop, categoryOf[shop]])).changed).toBe(1);
  });
  test.each([["roma.konobar", PIZZERIA], ["roma.kuhinja", PIZZERIA], ["roma.vlasnik", SONI_HAN], ["roma.menadzer", SONI_HAN]])("%s cannot change shop …%s", async (who, shop) => {
    expect((await as(who, PRICE, [dishOf[shop]])).changed).toBe(0);
    expect((await as(who, "delete from dishes where id = $1", [dishOf[shop]])).changed).toBe(0);
    await expect(as(who, ADD, [shop, categoryOf[shop]])).rejects.toThrow(/row-level security/);
  });
  test("a dish cannot move to another shop or use its category", async () => {
    await expect(as("roma.vlasnik", "update dishes set branch_id = $1 where id = $2", [SONI_HAN, dishOf[PIZZERIA]])).rejects.toThrow(/row-level security/);
    await expect(as("roma.vlasnik", ADD, [PIZZERIA, categoryOf[SONI_HAN]])).rejects.toThrow(/foreign key/);
  });
  test("a waiter marks a dish as sold out, only in the own shop", async () => {
    const off = "select private.set_dish_available($1, false) as ok";
    expect((await as("roma.konobar", off, [dishOf[PIZZERIA]])).rows).toEqual([{ ok: true }]);
    expect((await as("roma.konobar", off, [dishOf[PANONIKA]])).rows).toEqual([{ ok: false }]);
  });
  test("a category with dishes cannot be deleted", () =>
    expect(as("roma.vlasnik", "delete from menu_categories where id = $1", [categoryOf[PIZZERIA]])).rejects.toThrow(/foreign key/));
  test("PostgreSQL refuses a vegan dish with milk", () =>
    expect(as("roma.vlasnik", "update dishes set labels = '{vegan}', allergens = '{milk}' where id = $1", [dishOf[PIZZERIA]])).rejects.toThrow(/check constraint/));
});

describe("visitors", () => {
  const count = async (query: string, values: unknown[]) => (await as("visitor", query, values)).rows.length;
  const DISHES = "select id from dishes where branch_id = $1";
  test("read the menu only of an active shop with a digital menu", async () => {
    expect(await count(DISHES, [PIZZERIA])).toBeGreaterThan(0);
    try {
      await db.query("update branches set status = 'suspended' where id = $1", [PIZZERIA]);
      expect(await count(DISHES, [PIZZERIA])).toBe(0);
      expect(await count("select weekday from opening_hours where branch_id = $1", [PIZZERIA])).toBe(0);
      await db.query("delete from branch_services where branch_id = $1 and service = 'menu'", [SONI_HAN]);
      expect(await count(DISHES, [SONI_HAN])).toBe(0);
    } finally {
      await db.query("update branches set status = 'active' where id = $1", [PIZZERIA]);
      await db.query("insert into branch_services (branch_id, service) values ($1, 'menu')", [SONI_HAN]);
    }
  });
  test("change nothing", () => expect(as("visitor", PRICE, [dishOf[PIZZERIA]])).rejects.toThrow(/permission denied/));
});

describe("shops", () => {
  const STATUS = "select private.set_shop_status($1, 'suspended', true) as ok";
  test("only Admin suspends a shop", async () => {
    expect((await as("klopa.admin", STATUS, [PIZZERIA])).rows).toEqual([{ ok: true }]);
    expect((await as("roma.vlasnik", STATUS, [PIZZERIA])).rows).toEqual([{ ok: false }]);
    await expect(as("roma.vlasnik", "update branches set status = 'active' where id = $1", [PIZZERIA])).rejects.toThrow(/permission denied/);
  });
  test("the manager changes the phone, the waiter does not", async () => {
    const phone = "update branches set phone = '035 555 999' where id = $1";
    expect((await as("roma.menadzer", phone, [PIZZERIA])).changed).toBe(1);
    expect((await as("roma.konobar", phone, [PIZZERIA])).changed).toBe(0);
    expect((await as("roma.vlasnik", phone, [SONI_HAN])).changed).toBe(0);
  });
  test("an owner cannot add shops, services or owners", async () => {
    await expect(as("roma.vlasnik", "insert into businesses (name) values ('X')")).rejects.toThrow(/row-level security/);
    await expect(as("roma.vlasnik", "insert into branch_services (branch_id, service) values ($1, 'delivery')", [PANONIKA])).rejects.toThrow(/row-level security/);
    expect((await as("roma.vlasnik", "delete from branch_services where branch_id = $1", [PANONIKA])).changed).toBe(0);
  });
  test("Admin helps owners but cannot change another Admin", async () => {
    const off = "update users set disabled = true where id = $1";
    expect((await as("klopa.admin", off, [ids["sonihan.vlasnik"]])).changed).toBe(1);
    expect((await as("klopa.admin", off, [ids["klopa.admin"]])).changed).toBe(0);
  });
});

describe("photos", () => {
  const NEW = "insert into photos (branch_id, dish_id, small, large) values ($1, $2, '\\x01', '\\x01')";
  test.each([["roma.vlasnik", PIZZERIA], ["roma.menadzer", PANONIKA], ["klopa.admin", SONI_HAN]])("%s adds a photo and a cover", async (who, shop) => {
    expect((await as(who, NEW, [shop, dishOf[shop]])).changed).toBe(1);
    expect((await as(who, NEW, [shop, null])).changed).toBe(1);
  });
  test.each([["roma.konobar", PIZZERIA], ["roma.vlasnik", SONI_HAN], ["roma.menadzer", SONI_HAN]])("%s cannot add one in shop …%s", (who, shop) =>
    expect(as(who, NEW, [shop, null])).rejects.toThrow(/row-level security/));
  test("a photo cannot hang on a dish of another shop", () => expect(as("roma.vlasnik", NEW, [PIZZERIA, dishOf[SONI_HAN]])).rejects.toThrow(/foreign key/));
  test("visitors cannot add one", () => expect(as("visitor", NEW, [PIZZERIA, null])).rejects.toThrow(/permission denied/));
  test("too large is refused", () =>
    expect(as("roma.vlasnik", "insert into photos (branch_id, small, large) values ($1, '\\x01', convert_to(repeat('x', 400001), 'UTF8'))", [PIZZERIA])).rejects.toThrow(/check constraint/));

  test("guests see it only while the shop is active and has a menu, and it goes with the dish", async () => {
    const see = async (who: string) => (await as(who, "select dish_id is null as cover from photos where branch_id = $1 order by 1", [PIZZERIA])).rows.map((x) => x.cover);
    const dish = (await db.query<{ id: string }>("insert into dishes (branch_id, category_id, name_bs, price) values ($1, $2, 'Proba', 100) returning id", [PIZZERIA, categoryOf[PIZZERIA]])).rows[0].id;
    try {
      await db.query(NEW, [PIZZERIA, dish]);
      await db.query(NEW, [PIZZERIA, null]);
      expect(await see("visitor")).toEqual([false, true]);
      await db.query("delete from branch_services where branch_id = $1 and service = 'menu'", [PIZZERIA]);
      expect(await see("visitor")).toEqual([true]);
      await db.query("update branches set status = 'suspended' where id = $1", [PIZZERIA]);
      expect(await see("visitor")).toEqual([]);
      expect(await see("roma.konobar")).toEqual([false, true]);
      expect(await see("sonihan.vlasnik")).toEqual([]);
      expect((await as("sonihan.vlasnik", "delete from photos")).changed).toBe(0);
      expect((await as("roma.konobar", "delete from photos")).changed).toBe(0);
      await db.query("delete from dishes where id = $1", [dish]);
      expect(await see("roma.konobar")).toEqual([true]);
    } finally {
      await db.query("delete from dishes where id = $1", [dish]);
      await db.query("delete from photos");
      await db.query("update branches set status = 'active' where id = $1", [PIZZERIA]);
      await db.query("insert into branch_services (branch_id, service) values ($1, 'menu') on conflict do nothing", [PIZZERIA]);
    }
  });
});
