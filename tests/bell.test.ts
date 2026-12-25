import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The small window under the bell. Only the sign-in is imitated: what a person may see is decided by the real code and PostgreSQL. */
type Me = { id: string; ready?: boolean; seenAt?: Date } | null;
const who = vi.hoisted(() => ({ admin: null as Me, member: null as Me, customer: null as Me }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
vi.mock("@/server/access", () => ({ getAdmin: async () => who.admin, getMember: async () => who.member, getCustomer: async () => who.customer }));
const { readLatest } = await import("@/server/latest-news"), { readShopNews } = await import("@/server/shop-news");

const ROMA = "00000000-0000-4000-8000-000000000101", ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002", WEB = "localhost:3000", SHOP = "business.localhost:3000", ADMIN = "admin.localhost:3000", OLD = new Date(0);
let db: PGlite, empty: Blob, me: Record<string, string>, number = 7000;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec("delete from orders; delete from bookings"); // the invented ones are as new as the test
  for (const [id, n] of [[ANA, 1], [IVO, 2]])
    await db.exec(`insert into users (id, name, email, email_verified) values ('${id}', 'Test ${n}', 'b${n}@example.com', true); insert into customers (user_id, phone, phone_key) values ('${id}', '061 555 00${n}', '06155500${n}')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
  Object.assign(who, { admin: null, member: null, customer: null });
}, 30_000);

const as = (name: string): Me => ({ id: me[name] });
/** Finished orders of a customer. The first one is the newest. */
async function orders(count: number, customer = ANA) {
  for (let i = 0; i < count; i++) {
    const { rows: [o] } = await db.query<{ id: string }>("insert into orders (branch_id, number, kind, channel, source, name, phone, phone_key, customer_id, status, total, created_at, closed_at) values ($1, $2, 'order', 'pickup', 'guest', 'Test', '061 555 001', '061555001', $3, 'completed', 1000, now() - make_interval(mins => $4), now()) returning id", [ROMA, ++number, customer, i + 1]);
    await db.query("insert into order_log (order_id, branch_id, what, status, at) values ($1, $2, 'status', 'completed', now() - make_interval(mins => $3))", [o.id, ROMA, i + 1]);
  }
}

describe("the window of a shop", () => {
  test("shows the newest 8, in the order of the whole page, with links to the shop", async () => {
    await orders(11);
    who.member = as("roma.vlasnik");
    const found = (await readLatest(SHOP, "bs", "pizzeria-roma"))!, all = await readShopNews(me["roma.vlasnik"], ROMA);
    expect(found.list.map((n) => n.id)).toEqual(all.slice(0, 8).map((n) => n.id));
    expect(found.list[0]).toMatchObject({ href: expect.stringMatching(/^\/shop\/pizzeria-roma\//), fresh: true });
    expect(found.more).toBe(all.length - 8);
  });
  test("the bell stays loud while new ones did not fit, and is quiet when all were shown", async () => {
    who.member = as("roma.vlasnik");
    const seen = async () => (await db.query("select 1 from shop_seen where user_id = $1 and seen_at > now() - interval '30 seconds'", [me["roma.vlasnik"]])).rows.length;
    await db.exec("delete from shop_seen");
    await orders(9);
    await readLatest(SHOP, "bs", "pizzeria-roma");
    expect(await seen()).toBe(0);
    // Now everything but the two newest orders was seen before.
    await db.query("insert into shop_seen (user_id, branch_id, seen_at) values ($1, $2, now() - interval '150 seconds')", [me["roma.vlasnik"], ROMA]);
    expect((await readLatest(SHOP, "bs", "pizzeria-roma"))!.more).toBe(0);
    expect(await seen()).toBe(1);
    expect((await readLatest(SHOP, "bs", "pizzeria-roma"))!.list.some((n) => n.fresh)).toBe(false);
  });
  test("nobody sees the news of another shop, and nobody without sign-in", async () => {
    await orders(1);
    expect(await readLatest(SHOP, "bs", "pizzeria-roma")).toBeNull();
    who.member = as("sonihan.vlasnik");
    expect(await readLatest(SHOP, "bs", "pizzeria-roma")).toBeNull();
    expect(await readLatest(SHOP, "bs", "")).toBeNull();
    expect(await readLatest(ADMIN, "bs", "")).toBeNull();
    expect(await readLatest(ADMIN, "bs", "pizzeria-roma")).toBeNull();
  });
});

describe("the window of Admin", () => {
  test("shows the news of Klopa, and of one shop when Admin looks at it", async () => {
    await orders(1);
    who.admin = as("klopa.admin");
    const own = (await readLatest(ADMIN, "en", ""))!;
    expect(own.list.length).toBeLessThanOrEqual(8);
    expect(own.list.some((n) => n.title === "New customer" || n.text.includes("061 555 001"))).toBe(true);
    expect((await readLatest(ADMIN, "en", "pizzeria-roma"))!.list[0].href).toMatch(/^\/as\/pizzeria-roma\//);
  });
});

describe("the window of a customer", () => {
  test("shows only their own news, and needs a finished sign-in", async () => {
    await orders(10);
    await orders(1, IVO);
    expect(await readLatest(WEB, "bs", "")).toBeNull();
    who.customer = { id: ANA, ready: false };
    expect(await readLatest(WEB, "bs", "")).toBeNull();
    who.customer = { id: ANA, ready: true, seenAt: OLD };
    expect(await readLatest(WEB, "bs", "pizzeria-roma")).toMatchObject({ more: 2, list: { length: 8 } });
    who.customer = { id: IVO, ready: true, seenAt: OLD };
    const { list, more } = (await readLatest(WEB, "bs", ""))!;
    expect([list.length, more]).toEqual([1, 0]);
    expect(list[0].href).toMatch(/^\/order\//);
    expect((await db.query<{ ok: boolean }>("select seen_at > now() - interval '1 minute' as ok from customers where user_id = $1", [IVO])).rows[0].ok).toBe(true);
  });
});
