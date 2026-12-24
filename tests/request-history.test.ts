import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { requestRefusal, servicesPublished, servicesRequest } from "@/core/admin-input";
import { planAnswer } from "@/core/billing-input";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Who asked, what they asked for, who changed it and what was published in the end: with the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const shops = await import("@/server/admin-shops"), bill = await import("@/server/billing"), { NotAllowed, Refused } = await import("@/server/accounts"), { readShopNews, unreadNews } = await import("@/server/shop-news"), { readNews, readOverview } = await import("@/server/overview");

const ROMA = "00000000-0000-4000-8000-000000000101", HAN = "00000000-0000-4000-8000-000000000103", LAST = "20270110090000_request_history.sql";
let db: PGlite, empty: Blob, me: Record<string, string>;
const people = async () => Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db); await seed(db); await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = await people();
}, 30_000);

const admin = () => me["klopa.admin"], owner = () => me["roma.vlasnik"], manager = () => me["roma.menadzer"], waiter = () => me["roma.konobar"];
const read = (who = admin()) => shops.readServices(who, ROMA), history = async (who?: string) => (await read(who)).history;
const ask = (who: string, services: string[], pack?: string) => shops.askServices(who, servicesRequest.parse({ branch: ROMA, services, listed: "on", ...(pack === undefined ? {} : { package: pack }) }));
const publish = async (services: string[], pack = "") => shops.publishServices(admin(), servicesPublished.parse({ branch: ROMA, services, listed: "on", agreed: "on", state: (await read()).state, package: pack }));
const refuse = async (who = admin(), id?: string) => shops.closeRequest(who, requestRefusal.parse({ branch: ROMA, id: id ?? (await read()).request!.id, reason_text: "Prvo popunite meni." }));
const answers = async (who: string) => (await readShopNews(who, ROMA)).filter((n) => n.kind === "approved" || n.kind === "rejected");

describe("a request for services", () => {
  test("answers who asked, for what, who changed it and what was published", async () => {
    const before = (await read()).services;
    await ask(manager(), ["menu", "pickup"]);
    expect((await history())[0]).toMatchObject({ status: "pending", asked: { role: "manager", who: { klopa: false } }, before: { services: before }, wanted: { services: ["menu", "pickup"] }, published: null, answered: null });
    await publish(["menu", "pickup"]);
    const [r] = await history(), name = (await db.query<{ name: string }>("select name from users where id = $1", [admin()])).rows[0].name;
    expect(r).toMatchObject({ status: "approved", before: { services: before }, wanted: { services: ["menu", "pickup"] }, published: { services: ["menu", "pickup"] }, other: false, answered: { who: { name, klopa: true } } });
    expect(await history()).toHaveLength(1); // the request and the publishing are one entry
    expect((await read()).request).toBeNull();
  });
  test("shows when something else was published", async () => {
    await ask(owner(), ["menu", "pickup", "delivery"], "all");
    await publish(["menu", "pickup"]);
    expect((await history(owner()))[0]).toMatchObject({ other: true, wanted: { pack: "all" }, published: { services: ["menu", "pickup"], pack: "" } });
    expect(await answers(owner())).toMatchObject([{ kind: "approved", about: "services", other: true }]);
  });
  test("stays when a new one takes its place, and a second tap adds nothing", async () => {
    await ask(manager(), ["menu"]); await ask(manager(), ["menu"]);
    expect(await history()).toHaveLength(1);
    await ask(owner(), ["menu", "pickup"], "");
    const list = await history();
    expect(list.map((r) => r.status)).toEqual(["pending", "replaced"]);
    expect(list[1]).toMatchObject({ asked: { role: "manager" }, wanted: { services: ["menu"] }, published: null });
    expect(list[1].answered!.who).toEqual(list[0].asked!.who); // the owner took its place
    expect((await readOverview(admin(), 7)).asked).toHaveLength(1);
    expect((await readNews(admin())).filter((n) => n.title === "feed.request")).toHaveLength(1);
  });
  test("a refusal needs a reason, changes nothing, and the shop reads it", async () => {
    expect(requestRefusal.safeParse({ branch: ROMA, id: HAN, reason_text: "  a " }).success).toBe(false);
    const before = await read();
    await ask(manager(), ["menu"]);
    const id = (await read()).request!.id;
    await expect(refuse(owner(), id)).rejects.toThrow(/row-level security/);
    await refuse();
    expect(await read()).toMatchObject({ services: before.services, request: null });
    for (const who of [owner(), manager()]) {
      expect((await history(who))[0]).toMatchObject({ status: "rejected", reason: "Prvo popunite meni.", answered: { who: { name: "", klopa: true } } }); // the shop sees Klopa, not the person
      expect(await answers(who)).toMatchObject([{ kind: "rejected", about: "services", reason: "Prvo popunite meni.", page: "services", fresh: true }]);
      expect((await unreadNews(who, [ROMA])).get(ROMA)!.n).toBeGreaterThan(0);
    }
    expect((await shops.listAttention(admin())).get(ROMA)!.asked).toBe(false);
    await ask(manager(), ["menu"]); // a new request is possible
  });
  test("a refusal is only for the request that Admin saw", async () => {
    await ask(manager(), ["menu"]);
    const { id } = (await read()).request!;
    await ask(owner(), ["menu", "pickup"], "");
    await expect(refuse(admin(), id)).rejects.toEqual(new Refused("setup.stale"));
    expect((await read()).request).not.toBeNull();
  });
  test("a worker sees only what was published, a manager no package, another shop nothing", async () => {
    await ask(owner(), ["menu", "pickup"], "all"); await publish(["menu", "pickup"], "all");
    await ask(owner(), ["menu"], ""); await refuse();
    const [seen, ...more] = await history(waiter());
    expect([more, await answers(waiter())]).toEqual([[], []]);
    expect(seen).toMatchObject({ status: "published", asked: null, reason: "", answered: { who: null }, published: { services: ["menu", "pickup"], pack: null } });
    expect((await history(manager())).flatMap((r) => [r.before?.pack, r.wanted?.pack, r.published?.pack ?? null])).toEqual([null, null, null, null, null, null]);
    await expect(shops.readServices(me["sonihan.vlasnik"], ROMA)).rejects.toBeInstanceOf(NotAllowed);
  });
  test("a change by Klopa alone says so", async () => {
    await publish(["menu"]);
    expect((await history())[0]).toMatchObject({ status: "published", asked: null, known: true, published: { services: ["menu"] }, answered: { who: { klopa: true } } });
  });
});

test("a refused request for the subscription keeps who, when and why", async () => {
  await db.exec(`delete from subscription_lines where branch_id = '${ROMA}'; insert into subscription_lines (branch_id, package, price, from_day) values ('${ROMA}', 'sales', 5900, '2026-10-01')`);
  await bill.askPlan(owner(), { branch: ROMA, kind: "package", ref: "all" });
  const { id } = (await bill.readBilling(admin(), ROMA)).waiting[0], no = { branch: ROMA, id, yes: "false" };
  expect(planAnswer.safeParse(no).success).toBe(false);
  expect(planAnswer.safeParse({ ...no, yes: "true" }).success).toBe(true);
  await bill.answerPlan(admin(), planAnswer.parse({ ...no, reason_text: "Dogovoreno za januar." }));
  expect((await bill.readBilling(owner(), ROMA)).answered).toMatchObject([{ status: "rejected", package_before: "sales", reason: "Dogovoreno za januar.", asked: { klopa: false }, answered: { name: "", klopa: true } }]);
  expect(await answers(owner())).toMatchObject([{ kind: "rejected", about: "plan", reason: "Dogovoreno za januar." }]);
  expect([(await bill.readBilling(manager(), ROMA).catch(() => null))?.answered ?? [], await answers(manager())]).toEqual([[], []]); // it is about money
});

test("old records stay, and only what is certain is filled in", async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  const files = readdirSync("supabase/migrations").sort(), after = files.indexOf(LAST);
  for (const f of files.slice(0, after)) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await seed(db); await seedAccounts(db);
  me = await people();
  const at = "2020-01-05T10:00:00.123456Z", log = "insert into audit_log (at, user_id, branch_id, business_id, action) select $1, $2, id, business_id, $4 from branches where id = $3";
  await db.query("insert into service_history (branch_id, at, services_before, listed_before, services, listed) values ($1, $2, '{menu}', true, '{menu,pickup}', true), ($1, '2020-01-04', '{menu}', true, '{menu}', false)", [ROMA, at]);
  await db.query(log, [at, admin(), ROMA, "shop_services"]);
  await db.query("insert into service_requests (branch_id, services, listed, user_id, at) values ($1, '{menu}', true, $2, now()), ($3, '{menu}', true, $4, '2000-01-01')", [ROMA, manager(), HAN, me["sonihan.vlasnik"]]);
  await db.query("insert into plan_requests (branch_id, kind, ref, user_id, status, answered_at) values ($1, 'package', 'all', $2, 'rejected', now())", [ROMA, owner()]);
  const form = "insert into applications (status, name, owner, phone, address, city_id, types, services, branch_id, decided_at) values";
  await db.query(`${form} ('accepted', 'Test', 'Test Osoba', '061 000 111', 'Testna 1', 'tuzla', '{cafe}', '{menu}', $1, now()), ('rejected', 'Test 2', 'Test Osoba', '061 000 112', 'Testna 1', 'tuzla', '{cafe}', '{menu}', null, now())`, [HAN]);
  await db.query(log, [at, admin(), HAN, "shop_created"]);

  for (const f of files.slice(after)) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  const list = await history();
  expect(list).toHaveLength(3);
  expect(list[0]).toMatchObject({ status: "pending", asked: { role: "manager" }, before: null });
  expect(list[1]).toMatchObject({ known: false, asked: null, answered: { who: { klopa: true } } }); // the activity has the same moment
  expect(list[2]).toMatchObject({ known: false, asked: null, answered: { who: null } });
  expect((await shops.readServices(admin(), HAN)).history[0].asked).toMatchObject({ role: null }); // the role began after the request
  expect((await bill.readBilling(admin(), ROMA)).answered).toMatchObject([{ status: "rejected", answered: null, reason: "", package_before: null }]);
  expect((await db.query("select status, decided_by from applications order by status")).rows).toEqual([{ status: "accepted", decided_by: admin() }, { status: "rejected", decided_by: null }]);
  await publish(["menu"]); // an old request can still be answered
  expect((await history())[0]).toMatchObject({ status: "approved", wanted: { services: ["menu"] }, published: { services: ["menu"] } });
}, 60_000);
