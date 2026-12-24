import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { requestRefusal, servicesRequest } from "@/core/admin-input";
import { planAnswer } from "@/core/billing-input";
import { localTime } from "@/core/hours";
import * as form from "@/core/marketing-input";
import { fitsRequest, readRequestFilter } from "@/core/requests";
import { application } from "@/core/shop";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The page of Admin with all requests in one list, with the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "1.1.1.1" }), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const { countRequests, readRequests } = await import("@/server/requests"), shops = await import("@/server/admin-shops"), bill = await import("@/server/billing"), ads = await import("@/server/marketing"), apply = await import("@/server/applications"), { NotAllowed } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", HAN = "00000000-0000-4000-8000-000000000103", LAST = "20270111090000_ad_request_history.sql", TODAY = localTime(new Date()).day;
let db: PGlite, empty: Blob, me: Record<string, string>;
const people = async () => Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
const use = () => { (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) }); };
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db); await seed(db); await seedAccounts(db);
  await db.exec("delete from ad_campaigns; delete from applications; delete from plan_requests; delete from service_history; delete from service_requests");
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => { db = await PGlite.create({ loadDataDir: empty }); use(); me = await people(); }, 30_000);

const admin = () => me["klopa.admin"], owner = () => me["roma.vlasnik"], manager = () => me["roma.menadzer"];
const list = async (query: Record<string, string> = {}) => (await readRequests(admin())).list.filter((r) => fitsRequest(r, readRequestFilter(query))), types = async (query: Record<string, string>) => (await list(query)).map((r) => r.type).sort();
const newShop = () => apply.sendApplication(application.parse({ name: "Kafe Proba", owner: "Test Osoba", company: "Proba Firma", phone: "061 000 111", address: "Testna 1", city: "tuzla", description: "Kafa", types: ["cafe"], services: ["menu"], listed: "on" }));
const services = () => shops.askServices(manager(), servicesRequest.parse({ branch: ROMA, services: ["menu"], listed: "on" }));
const plan = () => bill.askPlan(owner(), { branch: ROMA, kind: "package", ref: "all" });
const place = async () => { const once = randomUUID(), kind = (await ads.readShopMarketing(owner(), ROMA)).kinds.find((k) => k.kind === "featured")!; await ads.askAd(owner(), form.adAsk.parse({ branch: ROMA, once, adKind: "featured", length: "0", adPos: "1", start: TODAY, price: String(kind.prices![0]) })); return once; };
const all = async () => { await newShop(); await services(); await plan(); return place(); };
const ad = async () => { const r = (await list({ type: "ads" }))[0]; if (r.type !== "ads") throw new Error("not an ad"); return r; };

describe("all requests in one list", () => {
  test("has every kind with the person and the shop, the one that waits longest first", async () => {
    await all();
    const now = await list();
    expect(now.map((r) => r.type)).toEqual(["shop", "services", "plan", "ads"]);
    expect(now.map((r) => r.shop?.slug)).toEqual([undefined, "pizzeria-roma", "pizzeria-roma", "pizzeria-roma"]);
    expect(now[1].data).toMatchObject({ asked: { role: "manager", who: { klopa: false } }, wanted: { services: ["menu"] } });
    expect(now[2].data).toMatchObject({ kind: "package", ref: "all", package_before: "sales", asked: { klopa: false } });
    expect(now[3].data).toMatchObject({ kind: "featured", who: { klopa: false }, asked: { pos: 1 }, approved: null, by: null, automatic: false });
    expect(await countRequests(admin())).toBe(4);
  });
  test("is only for Admin", async () => {
    await all();
    for (const who of [owner(), manager(), me["roma.konobar"]]) { await expect(readRequests(who)).rejects.toThrow(NotAllowed); await expect(countRequests(who)).rejects.toThrow(NotAllowed); }
  });
  test("keeps the answers with the person and the reason", async () => {
    const id = await all(), now = await list(), name = (await db.query<{ name: string }>("select name from users where id = $1", [admin()])).rows[0].name;
    await apply.rejectApplication(admin(), { id: now[0].id, reason_text: "Nije ugostiteljski objekat." });
    await shops.closeRequest(admin(), requestRefusal.parse({ branch: ROMA, id: now[1].id, reason_text: "Prvo popunite meni." }));
    await bill.answerPlan(admin(), planAnswer.parse({ branch: ROMA, id: now[2].id, yes: "false", reason_text: "Dogovoreno za januar." }));
    await ads.rejectAd(admin(), { id, reason_text: "Nema slobodnog mjesta." });
    const done = await list({ status: "rejected" });
    expect(done.map((r) => r.type)).toEqual(["ads", "plan", "services", "shop"]); // the newest answer first
    expect(done.map((r) => r.data.reason)).toEqual(["Nema slobodnog mjesta.", "Dogovoreno za januar.", "Prvo popunite meni.", "Nije ugostiteljski objekat."]);
    expect([done[0], done[1], done[2], done[3]].map((r) => r.data)).toMatchObject([{ by: { name } }, { answered: { name } }, { answered: { who: { name } } }, { by: name }]);
    expect([await list({ status: "open" }), await countRequests(admin())]).toEqual([[], 0]);
  });
  test("an application stays after its data is deleted, without the person", async () => {
    await newShop();
    const [{ id }] = await list();
    await apply.rejectApplication(admin(), { id, reason_text: "Dupla prijava." });
    await apply.deleteApplication(admin(), { id });
    const [r] = await list();
    expect(r).toMatchObject({ status: "rejected", phone: "", shop: null });
    expect(JSON.stringify(r)).not.toMatch(/Test Osoba|061 000 111|Kafe Proba|Testna/);
  });
  test("a replaced request for services is finished", async () => {
    await services();
    await shops.askServices(owner(), servicesRequest.parse({ branch: ROMA, services: ["menu", "pickup"], listed: "on" }));
    expect((await list()).map((r) => r.status)).toEqual(["pending", "replaced"]);
    expect([(await list({ status: "done" })).length, (await list({ status: "replaced" })).length, await countRequests(admin())]).toEqual([1, 1, 1]);
  });
});

describe("a paid place", () => {
  test("keeps what was asked beside what was approved, also when the campaign changes later", async () => {
    const id = await place(), asked = (await ad()).data.asked!, save = (adDays: string, adPrice: string) => ads.saveCampaign(admin(), form.adSave.parse({ campaign: id, once: randomUUID(), adKind: "featured", adPos: "1", start: TODAY, adDays, adPrice }));
    await save("3", "5");
    expect((await ad()).data).toMatchObject({ asked, approved: { pos: 1, days: 3, price: 500 }, by: { klopa: true } });
    await save("5", "5");
    expect((await ad()).data).toMatchObject({ asked, approved: { days: 3 } });
  });
  test("approved exactly as asked", async () => {
    const id = await place();
    await ads.approveAd(admin(), { id });
    const { data } = await ad();
    expect(data.approved).toEqual(data.asked);
    expect(data.by).toMatchObject({ klopa: true });
  });
  test("automatic approval has no person, and Klopa's own campaigns are not requests", async () => {
    await db.exec("update ad_settings set auto = true");
    await place();
    await ads.saveCampaign(admin(), form.adSave.parse({ once: randomUUID(), shop: HAN, adKind: "featured", adPos: "2", start: TODAY, adDays: "7", adPrice: "0" }));
    expect(await list()).toHaveLength(1);
    expect(await ad()).toMatchObject({ status: "approved", data: { automatic: true, by: null, who: { klopa: false } } });
  });
  test("shops cannot read who asked and who answered", async () => {
    await place();
    await expect(db.transaction(async (tx) => { await tx.exec(`set local role app_member; select set_config('app.user_id', '${owner()}', true)`); await tx.query("select answered_by from ad_campaigns"); })).rejects.toThrow(/permission denied/);
  });
});

describe("filters", () => {
  test("new, existing, type, status and search work together", async () => {
    await all();
    expect(await types({ from: "new" })).toEqual(["shop"]);
    expect(await types({ from: "existing" })).toEqual(["ads", "plan", "services"]);
    expect(await types({ from: "existing", type: "plan", status: "open", q: "ROMA" })).toEqual(["plan"]);
    expect(await types({ q: "proba firma" })).toEqual(["shop"]);
    expect(await types({ q: "061000111" })).toEqual(["shop"]);
    expect(await types({ q: "roma", status: "done" })).toEqual([]);
    const { rows: [f] } = await db.query<{ name: string }>("select f.name from businesses f join branches b on b.business_id = f.id where b.id = $1", [ROMA]);
    expect(await types({ q: f.name })).toEqual(["ads", "plan", "services"]);
  });
  test("a wrong web address shows everything, and new shops have no type", () => {
    expect(readRequestFilter({ from: "x", type: ["plan"], status: "?", q: ["a"] })).toEqual({ from: "all", type: "", status: "", q: "" });
    expect(readRequestFilter({ from: "new", type: "plan" })).toMatchObject({ from: "new", type: "" });
  });
});

test("older paid places get only what is certain", async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  const files = readdirSync("supabase/migrations").sort(), after = files.indexOf(LAST), run = async (names: string[]) => { for (const f of names) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8")); };
  await run(files.slice(0, after));
  await seed(db); await seedAccounts(db); me = await people();
  await db.exec("delete from ad_campaigns");
  const add = (at: string, status: string) => db.query(`insert into ad_campaigns (id, branch_id, kind, pos, days, price, want_at, asked_at, status, answered_at, from_at, to_at)
    values (gen_random_uuid(), $1, 'featured', 1, 7, 900, now(), $2, $3, case when $3 <> 'pending' then now() end, case when $3 = 'approved' then now() end, case when $3 = 'approved' then now() end)`, [ROMA, at, status]);
  await add("2020-01-05T10:00:00.123456Z", "approved"); await add("2020-01-04T10:00:00Z", "rejected");
  await db.query("insert into audit_log (at, user_id, branch_id, business_id, action) select '2020-01-05T10:00:00.123456Z', $1, id, business_id, 'ad_asked' from branches where id = $2", [owner(), ROMA]);
  await run(files.slice(after)); use();
  const found = (await list({ type: "ads" })).map((r) => r.data).sort((a) => ("who" in a && a.who ? -1 : 1));
  expect(found).toMatchObject([{ who: { klopa: false }, asked: null, approved: null, by: null }, { who: null, asked: { pos: 1, days: 7, price: 900 }, approved: null, by: null }]);
}, 60_000);
