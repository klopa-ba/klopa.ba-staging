import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import * as rules from "@/core/cases";
import { localTime } from "@/core/hours";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { addAdmin, seedAccounts } from "../scripts/seed-accounts";

/* Complaints of customers to a shop, reports to Klopa and the overview for Admin, with the real server code and the rules of PostgreSQL. */
vi.mock("server-only", () => ({}));
vi.mock("react", async (real) => ({ ...(await real<typeof import("react")>()), cache: <T>(f: T) => f }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const api = await import("@/server/cases"), { NotAllowed, Refused } = await import("@/server/accounts"), { readShopNews, unreadNews } = await import("@/server/shop-news"), { readMyNews } = await import("@/server/customer-news"), { myOrder } = await import("@/server/customer-orders"), { readNews, readOverview } = await import("@/server/overview");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", HAN = "00000000-0000-4000-8000-000000000103", LAST = "20270113090000_cases.sql";
const ANA = "00000000-0000-4000-8000-0000000000a1", IVO = "00000000-0000-4000-8000-0000000000a2", order = (n: number) => `00000000-0000-4000-8000-00000000900${n}`;
let db: PGlite, empty: Blob, me: Record<string, string>;
const people = async () => Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
const use = () => { (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) }); };
// Ana has completed orders at Roma (1) and Panonika (4), an open one (2) and a cancelled one (3) at Roma. Ivo has one at Roma (5).
const orders = () => db.exec(`delete from orders;
  insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
  insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001'), ('${IVO}', '061 555 002', '061555002');
  insert into orders (id, branch_id, number, kind, channel, source, name, phone, phone_key, customer_id, status, created_at, closed_at)
    select v.id::uuid, v.branch::uuid, v.n, 'order', 'pickup', 'guest', 'Test', '061 555 001', '061555001', v.who::uuid, v.status, now(), case when v.status <> 'new' then now() end
    from (values ('${order(1)}', '${ROMA}', 2001, '${ANA}', 'completed'), ('${order(2)}', '${ROMA}', 2002, '${ANA}', 'new'), ('${order(3)}', '${ROMA}', 2003, '${ANA}', 'cancelled'), ('${order(4)}', '${PANONIKA}', 2001, '${ANA}', 'completed'), ('${order(5)}', '${ROMA}', 2004, '${IVO}', 'completed')) v (id, branch, n, who, status)`);
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db); await seed(db); await seedAccounts(db); await addAdmin(db, "drugi.admin", "Drugi Admin", "Klopa-test-2026"); await orders();
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => { db = await PGlite.create({ loadDataDir: empty }); use(); me = await people(); }, 30_000);

const refused = (key: TextKey) => new Refused(key), admin = () => me["klopa.admin"], second = () => me["drugi.admin"], owner = () => me["roma.vlasnik"], manager = () => me["roma.menadzer"];
const complain = (n: number, subject = "late", who = ANA) => api.sendComplaint(who, rules.newComplaint.parse({ id: order(n), subject, problem: "Kasnilo je sat." }));
const answer = (who: string, id: string, step: string, caseText = "") => api.stepComplaint(who, rules.caseStep.parse({ id, step, caseText }));
const act = (who: string, id: string, step: string, caseText = "") => api.stepCase(who, rules.caseStep.parse({ id, step, caseText }));
const tell = (who = manager(), topic = "orders", branch = ROMA) => api.sendShopCase(who, rules.shopCase.parse({ branch, topic, problem: "Ne stiže zvuk za narudžbu." }));
const list = async (who = owner(), branch = ROMA) => (await api.readComplaints(who, branch)).list;
const cases = async (only = {}) => (await api.readCases(admin(), only)).list;
const myNews = async () => (await readMyNews({ id: ANA, name: "Ana Test", email: "", ready: true, half: undefined, phone: "061 555 001", phoneKey: "061555001", offers: false, news: false, photo: null, seenAt: new Date(0) })).filter((n) => n.title.startsWith("feed.complaint")).map((n) => [n.title, n.shop, n.href, n.text]);
/** One query as this person, undone afterwards. The code of an error when PostgreSQL refuses. */
async function as(who: string, query: string) {
  let out: unknown;
  await db.transaction(async (tx) => {
    if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [me[who]]);
    await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
    try { const r = await tx.query(query); out = r.fields.length ? r.rows.length : r.affectedRows ?? 0; } catch (error) { out = (error as { code: string }).code; }
    await tx.rollback();
  });
  return out;
}
const PEOPLE = ["visitor", "roma.konobar", "roma.menadzer", "roma.vlasnik", "sonihan.vlasnik", "klopa.admin"];
const all = async (query: string) => { const out = []; for (const p of PEOPLE) out.push(await as(p, query)); return out; };

describe("complaints to the shop", () => {
  test("the customer sends, the shop answers and solves, the customer sees it", async () => {
    await complain(1);
    await expect(complain(1)).rejects.toEqual(refused("complaint.already"));
    for (const n of [3, 5]) await expect(complain(n)).rejects.toEqual(refused("track.goneTitle")); // cancelled, and of somebody else
    const [c] = await list();
    expect(c).toMatchObject({ subject: "late", number: 2001, status: "open", steps: [] });
    await answer(manager(), c.id, "take");
    await expect(answer(owner(), c.id, "take")).rejects.toEqual(refused("contact.changed"));
    await answer(manager(), c.id, "answer", "Provjeravamo s kuhinjom."); await answer(owner(), c.id, "note", "Kuhar je kasnio.");
    expect((await myOrder(ANA, order(1)))?.complaint).toEqual({ subject: "late", text: "Kasnilo je sat.", status: "progress", resolution: "Provjeravamo s kuhinjom." });
    await answer(owner(), c.id, "done", "Sljedeća dostava je besplatna.");
    expect((await list())[0]).toMatchObject({ status: "resolved", steps: [{ step: "take", text: "" }, { step: "answer" }, { step: "note", text: "Kuhar je kasnio." }, { step: "done", text: "Sljedeća dostava je besplatna." }] });
    expect((await list())[0].steps.map((s) => s.by)).toEqual((await db.query<{ name: string }>("select name from unnest($1::uuid[]) with ordinality as x (id, n) join users u on u.id = x.id order by n", [[manager(), manager(), owner(), owner()]])).rows.map((r) => r.name));
    const seen = await api.myReports(ANA);
    expect(seen).toMatchObject([{ klopa: false, topic: "late", name: "Pizzeria Roma", status: "resolved", resolution: "Sljedeća dostava je besplatna." }]);
    expect(JSON.stringify([seen, await myOrder(ANA, order(1)), await myNews()])).not.toContain("Kuhar");
    expect(await myNews()).toEqual(expect.arrayContaining([["feed.complaintAnswer", "Pizzeria Roma", `/order/${order(1)}`, "Provjeravamo s kuhinjom."], ["feed.complaintDone", "Pizzeria Roma", `/order/${order(1)}`, "Sljedeća dostava je besplatna."]]));
    await answer(owner(), c.id, "reopen", "Kupac se javio ponovo.");
    expect((await myOrder(ANA, order(1)))?.complaint).toMatchObject({ status: "progress", resolution: "Sljedeća dostava je besplatna." });
    expect((await db.query("select action from audit_log where action like 'complaint%' and branch_id = $1 order by at", [ROMA])).rows).toEqual([{ action: "complaint_progress" }, { action: "complaint_resolved" }, { action: "complaint_open" }]);
  });
  test("new ones first, with a number for each state", async () => {
    await complain(1); await complain(5, "wrong", IVO); await answer(owner(), (await list()).find((c) => c.number === 2004)!.id, "done", "Vraćen novac.");
    const { counts, list: rows } = await api.readComplaints(owner(), ROMA);
    expect([counts, rows.map((c) => c.status)]).toEqual([{ open: 1, progress: 0, resolved: 1 }, ["open", "resolved"]]);
    expect((await api.readComplaints(owner(), ROMA, "resolved")).list.map((c) => c.number)).toEqual([2004]);
  });
  test("workers, other shops and Klopa cannot answer", async () => {
    await complain(1); const [c] = await list();
    for (const who of [me["roma.konobar"], me["sonihan.vlasnik"], admin(), ANA]) await expect(answer(who, c.id, "answer", "Ne smije.")).rejects.toEqual(new NotAllowed());
    expect([await list(me["roma.konobar"]), await list(me["sonihan.vlasnik"]), (await list(admin())).length]).toEqual([[], [], 1]);
    expect((await list())[0]).toMatchObject({ status: "open", steps: [] });
  });
  test("an order outside Klopa goes only to Klopa, beside a normal complaint", async () => {
    await complain(1, "outside"); await complain(1);
    await expect(complain(1, "outside")).rejects.toEqual(refused("complaint.already"));
    expect([(await list()).map((c) => c.subject), await cases()]).toMatchObject([["late"], [{ topic: "outside", source: "customer", sender: "Ana Test", shop: "Pizzeria Roma", number: 2001, phone: "061 555 001" }]]);
    const [{ id }] = await cases(); await act(admin(), id, "done", "Razgovarali smo s objektom.");
    expect((await myOrder(ANA, order(1)))?.toKlopa).toEqual({ text: "Kasnilo je sat.", status: "resolved", resolution: "Razgovarali smo s objektom." });
    expect(await myNews()).toEqual([["feed.complaintDone", "Klopa", `/order/${order(1)}`, "Razgovarali smo s objektom."]]);
    // Nothing for the shop: no list, no news, no activity.
    const news = await readShopNews(owner(), ROMA);
    expect([await api.readShopCases(owner(), ROMA), news.filter((n) => n.kind === "complaint").length, news.filter((n) => n.kind === "helped" || n.kind === "answered")]).toEqual([[], 1, []]);
    expect((await db.query("select 1 from audit_log where branch_id = $1 and (action like 'complaint%' or action like 'case%')", [ROMA])).rows).toEqual([]);
    expect(await as("roma.vlasnik", "select id from klopa_cases")).toBe(0);
  });
});

describe("reports to Klopa", () => {
  test("a shop reports, Klopa takes, answers and closes, and every step stays", async () => {
    await tell();
    expect([await api.countCases(admin()), await cases()]).toMatchObject([1, [{ source: "shop", topic: "orders", shop: "Pizzeria Roma", takenBy: null, mine: false, status: "open" }]]);
    const [{ id }] = await cases();
    await act(admin(), id, "take"); await act(admin(), id, "take"); // the second tap changes nothing
    expect(await api.countCases(admin())).toBe(0);
    await act(second(), id, "take"); await act(second(), id, "note", "Pitati za telefon."); await act(second(), id, "answer", "Koji uređaj koristite?"); await act(admin(), id, "done", "Zvuk je popravljen.");
    expect(await cases()).toMatchObject([{ status: "resolved", takenBy: "Drugi Admin", resolution: "Zvuk je popravljen.", steps: [{ step: "take", by: "Admin Test" }, { step: "take", by: "Drugi Admin" }, { step: "note" }, { step: "answer" }, { step: "done", by: "Admin Test" }] }]);
    const [mine] = await api.readShopCases(owner(), ROMA);
    expect([mine.status, mine.resolution, mine.steps.map((s) => [s.step, s.text, s.by])]).toEqual(["resolved", "Zvuk je popravljen.", [["answer", "Koji uređaj koristite?", ""], ["done", "Zvuk je popravljen.", ""]]]);
    expect((await readShopNews(owner(), ROMA)).filter((n) => n.kind === "answered" || n.kind === "helped").map((n) => [n.kind, n.page])).toEqual([["helped", "help"], ["answered", "help"]]);
    expect((await unreadNews(owner(), [ROMA])).get(ROMA)?.n).toBeGreaterThanOrEqual(2);
    await act(admin(), id, "reopen", "Opet se dešava.");
    expect([(await api.readShopCases(owner(), ROMA))[0].steps.length, (await cases({ mine: true })).length, (await cases({ status: "progress", source: "shop" })).length, await cases({ source: "customer" }), (await api.readCases(admin(), { source: "customer" })).counts]).toEqual([2, 0, 1, [], { open: 0, progress: 0, resolved: 0 }]);
  });
  test("a customer reports a problem with the platform", async () => {
    await api.sendCase(ANA, rules.customerCase.parse({ topic: "site", problem: "Stranica se ne otvara." }));
    expect(await cases()).toMatchObject([{ source: "customer", sender: "Ana Test", shop: null, number: null, phone: "061 555 001" }]);
    expect((await readNews(admin())).filter((n) => n.title.startsWith("feed.case"))).toMatchObject([{ title: "feed.caseCustomer", href: "/cases" }]);
    expect((await readOverview(admin(), 7)).cases).toHaveLength(1);
    const [{ id }] = await cases(); await act(admin(), id, "answer", "Koji preglednik koristite?");
    expect(await cases()).toMatchObject([{ status: "progress", takenBy: "Admin Test" }]); // who answers first has it
    expect([await myNews(), await api.myReports(IVO)]).toEqual([[["feed.complaintAnswer", "Klopa", "/help", "Koji preglednik koristite?"]], []]);
    for (let i = 1; i < rules.MOST_OPEN; i++) await api.sendCase(ANA, { topic: "other", problem: `Problem ${i}` });
    await expect(api.sendCase(ANA, { topic: "other", problem: "Još jedan" })).rejects.toEqual(refused("case.tooMany"));
  });
  test("who may send and read for a shop, and only the owner about the invoice", async () => {
    for (const who of [me["roma.konobar"], me["sonihan.vlasnik"], admin()]) await expect(tell(who)).rejects.toMatchObject({ code: "42501" });
    await expect(tell(manager(), "billing")).rejects.toMatchObject({ code: "42501" });
    await tell(owner(), "billing"); await tell(manager());
    const topics = async (who: string, branch = ROMA) => (await api.readShopCases(who, branch)).map((c) => c.topic).sort();
    expect([await topics(owner()), await topics(manager()), await topics(me["roma.konobar"]), await topics(me["sonihan.vlasnik"]), await topics(me["sonihan.vlasnik"], HAN)]).toEqual([["billing", "orders"], ["orders"], [], [], []]);
  });
  test("only Klopa opens its list and does something there", async () => {
    await tell(); const [{ id }] = await cases();
    for (const who of [owner(), manager(), me["roma.konobar"], ANA]) {
      await expect(api.readCases(who)).rejects.toEqual(new NotAllowed()); await expect(api.countCases(who)).rejects.toEqual(new NotAllowed());
      await expect(act(who, id, "done", "Riješio sam.")).rejects.toEqual(new NotAllowed()); await expect(api.readQuality(who, 30)).rejects.toEqual(new NotAllowed());
    }
  });
});

describe("overview for Admin", () => {
  const today = localTime(new Date()).day;
  test("counts by shop, kind, state and time, without customers", async () => {
    await complain(1); await complain(5, "wrong", IVO); await complain(4, "late"); await complain(1, "outside");
    await answer(owner(), (await list()).find((c) => c.number === 2001)!.id, "done", "Riješeno.");
    const q = await api.readQuality(admin(), 7);
    expect(q.total).toMatchObject({ n: 3, was: 0, by: { open: 2, progress: 0, resolved: 1 }, kinds: [{ subject: "late", n: 2 }, { subject: "wrong", n: 1 }], orders: 4 });
    expect(q.shops.map((s) => [s.name, s.n, s.orders])).toEqual([["Pizzeria Roma", 2, 3], [expect.any(String), 1, 1]]);
    expect([q.parts.length, q.parts.at(-1)]).toEqual([7, { from: today, to: q.span.to, n: 3 }]);
    // Without the hours: a tiny number such as 0.0000061 contains the same digits as a phone number.
    expect(JSON.stringify(q, (key, value) => (key === "hours" ? undefined : value))).not.toMatch(/Ana|Ivo|061|Kasnilo|2001/);
    expect(await api.readQuality(admin(), 30, "pizzeria-roma")).toMatchObject({ total: { n: 2 }, choice: { shop: "pizzeria-roma" } });
    expect((await api.readQuality(admin(), 30, "nema")).total.n).toBe(3);
  });
  test("the period before, the columns and the total agree", () => {
    const shops = [{ id: "a", slug: "a", name: "A", firm: "F", city: "T" }, { id: "b", slug: "b", name: "B", firm: "F", city: "T" }, { id: "c", slug: "c", name: "C", firm: "F", city: "T" }];
    const span = rules.spanOf("2026-12-24", 84), one = (branch: string, day: string, hours: number | null = null) => ({ branch, day, subject: "late" as const, status: hours === null ? "open" as const : "resolved" as const, hours });
    expect([span.from, span.to, span.before, span.parts.length, span.parts[0], span.parts.at(-1)]).toEqual(["2026-10-02", "2026-12-25", "2026-07-10", 12, { from: "2026-10-02", to: "2026-10-09" }, { from: "2026-12-18", to: "2026-12-25" }]);
    const q = rules.qualityOf(span, shops, [one("a", "2026-10-02", 2), one("a", "2026-12-24", 4), one("a", "2026-10-01"), one("b", "2026-10-09")], new Map([["a", 50]]));
    expect([q.total.n, q.total.was, q.total.hours, q.shops.map((s) => [s.id, s.n, s.was]), q.quiet, q.parts.map((p) => p.n)]).toEqual([3, 1, 3, [["a", 2, 1], ["b", 1, 0]], ["C"], [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]]);
    expect([rules.per100(q.shops[0]), rules.per100(q.shops[1])]).toEqual([4, null]);
    expect(rules.SPAN_DAYS.map((d) => { const s = rules.spanOf("2026-12-24", d); return s.parts.at(-1)!.to === s.to && s.parts[0].from === s.from; })).toEqual([true, true, true, true]);
  });
});

describe("rights in PostgreSQL", () => {
  test("who reads and changes what", async () => {
    await complain(1); await tell(); const [c] = await list(), [k] = await cases(); await answer(owner(), c.id, "note", "Samo za nas."); await act(admin(), k.id, "note", "Samo za Klopu."); await act(admin(), k.id, "answer", "Provjeravamo.");
    const no = (n: number) => Array(n).fill("42501"); // order of PEOPLE: visitor, waiter, manager, owner, other owner, Admin
    expect(await all("select id from complaints")).toEqual(["42501", 0, 1, 1, 0, 1]);
    expect(await all("update complaints set status = 'progress'")).toEqual(["42501", 0, 1, 1, 0, 0]);
    expect(await all("select id from complaint_steps")).toEqual(["42501", 0, 1, 1, 0, 1]);
    expect(await all("select id from klopa_cases")).toEqual(["42501", 0, 1, 1, 0, 1]);
    expect(await all("update klopa_cases set status = 'progress'")).toEqual(["42501", 0, 0, 0, 0, 1]);
    expect(await all("select id from klopa_case_steps")).toEqual(["42501", 0, 1, 1, 0, 2]);
    for (const query of ["update complaints set text = 'drugo'", "update complaint_steps set text = 'drugo'", "delete from complaint_steps", "delete from complaints", "update klopa_cases set text = 'drugo'", "update klopa_case_steps set text = 'drugo'", "delete from klopa_cases", "delete from klopa_case_steps"]) expect(await all(query)).toEqual(no(6));
    const step = (table: string, column: string, id: string, who: string) => `insert into ${table} (${column}, user_id, step, text) values ('${id}', '${who}', 'answer', 'Tekst')`;
    expect([await as("roma.vlasnik", step("complaint_steps", "complaint_id", c.id, owner())), await as("roma.vlasnik", step("complaint_steps", "complaint_id", c.id, manager())), await as("klopa.admin", step("complaint_steps", "complaint_id", c.id, admin())), await as("sonihan.vlasnik", step("complaint_steps", "complaint_id", c.id, me["sonihan.vlasnik"]))]).toEqual([1, "42501", "42501", "42501"]);
    expect([await as("klopa.admin", step("klopa_case_steps", "case_id", k.id, admin())), await as("klopa.admin", step("klopa_case_steps", "case_id", k.id, second())), await as("roma.vlasnik", step("klopa_case_steps", "case_id", k.id, owner()))]).toEqual([1, "42501", "42501"]);
    // Nobody in a shop writes a report in the name of a customer or of a colleague.
    for (const values of [`'customer', '${owner()}', '${ROMA}', 'site'`, `'shop', '${manager()}', '${ROMA}', 'site'`, `'shop', '${owner()}', '${HAN}', 'site'`]) expect(await as("roma.vlasnik", `insert into klopa_cases (source, user_id, branch_id, topic, text) values (${values}, 'Neki tekst')`)).toBe("42501");
  });
  test("the forms and the steps", () => {
    expect(["take", "answer", "note", "done", "reopen"].map((step) => rules.caseStep.safeParse({ id: order(1), step }).success)).toEqual([true, false, false, false, false]);
    expect((["open", "progress", "resolved"] as const).map((s) => rules.CASE_STEPS.filter((x) => rules.mayDo(s, x)))).toEqual([["take", "answer", "note", "done"], ["answer", "note", "done"], ["note", "reopen"]]);
    expect(rules.mayDo("progress", "take", true)).toBe(true);
    expect([rules.customerCase.safeParse({ topic: "outside", problem: "Neki tekst" }).success, rules.customerCase.safeParse({ topic: "billing", problem: "Neki tekst" }).success, rules.newComplaint.safeParse({ id: order(1), subject: "late", problem: " da " }).success]).toEqual([false, false, false]);
  });
});

test("earlier complaints stay with their answers, and the confidential ones move to Klopa", async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  const files = readdirSync("supabase/migrations").sort(), after = files.indexOf(LAST), run = async (names: string[]) => { for (const f of names) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8")); };
  await run(files.slice(0, after)); await seed(db); await seedAccounts(db); await orders(); me = await people();
  await db.exec(`insert into complaints (order_id, branch_id, customer_id, subject, text, status, resolution, answered_at) values
    ('${order(1)}', '${ROMA}', '${ANA}', 'outside', 'Traže da zovem.', 'resolved', 'Riješeno s objektom.', now()), ('${order(5)}', '${ROMA}', '${IVO}', 'late', 'Kasnilo je.', 'resolved', 'Klopa je odgovorila.', now()), ('${order(2)}', '${ROMA}', '${ANA}', 'cash', 'Pogrešan kusur.', 'open', '', null)`);
  await run(files.slice(after)); use();
  expect((await list()).map((c) => [c.subject, c.status, c.resolution, c.steps])).toEqual([["cash", "open", "", []], ["late", "resolved", "Klopa je odgovorila.", []]]);
  expect(await cases()).toMatchObject([{ topic: "outside", status: "resolved", resolution: "Riješeno s objektom.", takenBy: null, steps: [] }]);
  expect((await myOrder(ANA, order(1)))?.toKlopa?.resolution).toBe("Riješeno s objektom.");
}, 60_000);
