import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { readFind } from "@/core/find";
import * as form from "@/core/review-input";
import { googleLink, shortName } from "@/core/reviews";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Reviews, complaints, the Google link and private messages, with the real server code and the rules of PostgreSQL. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const reviews = await import("@/server/reviews"), { Refused, NotAllowed } = await import("@/server/accounts"), { readMyNews } = await import("@/server/customer-news"), { readShopNews, unreadNews } = await import("@/server/shop-news"), { readNews } = await import("@/server/overview");
const { searchShops } = await import("@/server/shops"), { shopFrames } = await import("@/server/shop-frame"), { myOrder } = await import("@/server/customer-orders"), { readUse } = await import("@/server/billing");

const [ROMA, PANONIKA] = [1, 2].map((n) => `00000000-0000-4000-8000-00000000010${n}`), ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002", order = (n: number) => `00000000-0000-4000-8000-0000000b000${n}`;
const LINK = "https://g.page/r/abc/review";
let db: PGlite, empty: Blob, me: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  // Ana has a completed order at Roma (1), an open one (2), a cancelled one (3) and one at Panonika (4). Ivo has one at Roma (5).
  await db.exec(`delete from orders; delete from bookings;
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Marić Test', 'ana@example.com', true), ('${IVO}', 'Ivo', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001'), ('${IVO}', '061 555 002', '061555002');
    insert into orders (id, branch_id, number, kind, channel, source, name, phone, phone_key, customer_id, status, created_at, closed_at)
      select v.id::uuid, v.branch::uuid, v.n, 'order', 'pickup', 'guest', 'Test', '061 555 001', '061555001', v.who::uuid, v.status, now() - interval '4 hours', case when v.status <> 'new' then now() - interval '3 hours' end
      from (values ('${order(1)}', '${ROMA}', 2001, '${ANA}', 'completed'), ('${order(2)}', '${ROMA}', 2002, '${ANA}', 'new'), ('${order(3)}', '${ROMA}', 2003, '${ANA}', 'cancelled'), ('${order(4)}', '${PANONIKA}', 2001, '${ANA}', 'completed'), ('${order(5)}', '${ROMA}', 2004, '${IVO}', 'completed')) v (id, branch, n, who, status);
    insert into subscription_lines (branch_id, service, price, from_day) values ('${ROMA}', 'reviews', 1200, '2026-01-01')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
}, 30_000);

const refused = (key: TextKey) => new Refused(key), admin = () => me["klopa.admin"], ana = { id: ANA, name: "Ana Marić Test" };
const review = (n: number, stars = "5", comment = "", who = ana) => reviews.writeReview(who, form.newReview.parse({ id: order(n), stars, comment }));
const complain = (n: number, subject = "late", who = ANA) => reviews.sendComplaint(who, form.newComplaint.parse({ id: order(n), subject, problem: "Kasnilo je sat." }));
const setLink = (link = LINK, remind = "on") => reviews.saveGoogle(me.vlasnik, form.googleSetup.parse({ branch: ROMA, link, ...(remind && { remind }) }));
const write = (change = {}) => reviews.sendFeedback(form.newFeedback.parse({ slug: "pizzeria-roma", message: "Sve je bilo dobro.", ...change }));
const myNews = async () => (await readMyNews({ ...ana, email: "", ready: true, half: undefined, phone: "061 555 001", phoneKey: "061555001", offers: false, photo: null, seenAt: new Date(0) })).map((n) => n.title);
/** One query as this person or as a visitor, undone afterwards. The code of an error when PostgreSQL refuses. */
async function as(who: string, query: string, values: unknown[] = []) {
  let answer: unknown;
  await db.transaction(async (tx) => {
    if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [me[who]]);
    await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
    try { const r = await tx.query(query, values); answer = r.fields.length ? r.rows.length : r.affectedRows ?? 0; } catch (error) { answer = (error as { code: string }).code; }
    await tx.rollback();
  });
  return answer;
}

describe("rules", () => {
  test("only addresses of Google", () => {
    expect([LINK, "https://maps.app.goo.gl/AbC", "https://search.google.com/local/writereview?placeid=1", "https://www.google.ba/maps/place/x", "https://goo.gl/maps/x"].map((x) => googleLink(x) !== null)).toEqual([true, true, true, true, true]);
    expect(["http://g.page/r/a/review", "https://google.com.zlo.ba/x", "https://zlo.ba/google.com/", "https://g.page@zlo.ba/r", "javascript:alert(1)", "https://www.google.com/url?q=https://zlo.ba", "https://goo.gl/abc", "https://sites.google.com/x", "https://g.page", "g.page/r/a"].map(googleLink)).toEqual(Array(10).fill(null));
    expect([form.googleSetup.safeParse({ branch: ROMA, link: "https://zlo.ba" }).success, form.googleSetup.parse({ branch: ROMA, link: " " })]).toEqual([false, { branch: ROMA, link: "", remind: false }]);
  });
  test("names are short, and forms need enough", () => {
    expect(["Ana Marić", "  Ana  Marija đukić ", "Ana"].map(shortName)).toEqual(["Ana M.", "Ana Đ.", "Ana"]);
    expect(["0", "6", "", "5"].map((stars) => form.newReview.safeParse({ id: order(1), stars }).success)).toEqual([false, false, false, true]);
    expect([form.complaintAnswer.safeParse({ id: order(1), status: "resolved", resolution: "ok" }).success, form.complaintAnswer.safeParse({ id: order(1), status: "progress" }).success, form.newComplaint.safeParse({ id: order(1), subject: "late", problem: "    a" }).success]).toEqual([false, true, false]);
    expect([{ phone: "" }, { phone: "061 555 111" }, { phone: "abc" }].map((x) => form.newFeedback.safeParse({ slug: "a", message: "Dobro je", ...x }).success)).toEqual([true, true, false]);
  });
});

describe("reviews", () => {
  test("once, only for my own completed order", async () => {
    await review(1, "4", "Odlično");
    await expect(review(1)).rejects.toEqual(refused("review.already"));
    await expect(review(2)).rejects.toEqual(refused("review.early"));
    await expect(review(3)).rejects.toEqual(refused("review.early"));
    await expect(review(5)).rejects.toEqual(refused("track.goneTitle"));
    const seen = await reviews.readShopReviews(ROMA);
    expect([seen.rating, seen.latest.map((r) => [r.name, r.stars, r.text])]).toEqual([{ avg: 4, n: 1 }, [["Ana T.", 4, "Odlično"]]]);
    expect((await myOrder(ANA, order(1)))?.stars).toBe(4);
  });
  test("the rating leads the search, the filter and the order", async () => {
    await review(1, "4"); await review(5, "5", "", { id: IVO, name: "Ivo" }); await review(4, "5");
    const find = async (params: Record<string, string>) => (await searchShops(readFind({ town: "all", ...params }))).shops.map((s) => s.name);
    expect([await find({ rating: "4.5" }), await find({ rating: "4.8" }), (await find({})).length]).toEqual([expect.arrayContaining(["Pizzeria Roma"]), expect.not.arrayContaining(["Pizzeria Roma"]), 4]);
    await db.exec("update platform_settings set filters_off = '{rating}'");
    expect((await find({ rating: "4.8" })).length).toBe(4);
  });
  test("the manager answers once, and the customer hears about it", async () => {
    await review(1, "2", "Hladno");
    const [{ id }] = (await reviews.readReviews(me.vlasnik, ROMA)).list, reply = (who: string) => reviews.replyToReview(who, { branch: ROMA, id, reply: "Žao nam je." });
    expect((await shopFrames(me.vlasnik, [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["pickup"], role: "owner" }]))[0]).toMatchObject({ reviews: true, google: true, unanswered: 1 });
    await expect(reply(me.konobar)).rejects.toEqual(new NotAllowed());
    await reply(me.vlasnik);
    await expect(reply(me.vlasnik)).rejects.toEqual(new NotAllowed());
    expect([(await reviews.readShopReviews(ROMA)).latest[0].reply, await myNews()]).toEqual(["Žao nam je.", expect.arrayContaining(["feed.reply"])]);
    expect((await readNews(admin())).filter((n) => n.title === "feed.review")).toMatchObject([{ n: 2 }]); // Admin hears only about bad ones
    expect((await readShopNews(me.vlasnik, ROMA)).filter((n) => n.kind === "review")).toMatchObject([{ stars: 2, text: "Ana T.: Hladno" }]);
    expect((await readShopNews(me.konobar, ROMA)).filter((n) => n.kind === "review")).toEqual([]);
  });
});

describe("complaints", () => {
  test("one for each order, answered by Klopa", async () => {
    await complain(1);
    await expect(complain(1)).rejects.toEqual(refused("complaint.already"));
    await expect(complain(3)).rejects.toEqual(refused("track.goneTitle"));
    await expect(complain(5)).rejects.toEqual(refused("track.goneTitle"));
    const [c] = await reviews.readComplaints(admin()), answer = (who: string, status: string, resolution = "") => reviews.answerComplaint(who, form.complaintAnswer.parse({ id: c.id, status, resolution }));
    expect([c.subject, c.number, await reviews.countComplaints(admin()), (await reviews.readComplaints(admin(), "resolved")).length]).toEqual(["late", 2001, 1, 0]);
    await expect(answer(me.vlasnik, "resolved", "Riješeno")).rejects.toEqual(new NotAllowed());
    await answer(admin(), "progress");
    expect((await myNews()).includes("feed.complaintDone")).toBe(false);
    await answer(admin(), "resolved", "Objekat vraća novac.");
    expect([(await myOrder(ANA, order(1)))?.complaint, await reviews.countComplaints(admin()), (await myNews()).includes("feed.complaintDone")]).toEqual([{ subject: "late", text: "Kasnilo je sat.", status: "resolved", resolution: "Objekat vraća novac." }, 0, true]);
  });
  test("the shop does not see a complaint about orders outside Klopa, and no other shop sees any", async () => {
    await complain(1, "outside"); await complain(4);
    expect(await reviews.readComplaints(admin())).toHaveLength(2);
    const seen = async (branch: string) => (await readShopNews(me.vlasnik, branch)).filter((n) => n.kind === "complaint").length;
    expect([await seen(ROMA), await seen(PANONIKA)]).toEqual([0, 1]);
    const log = async (branch: string | null) => (await db.query("select 1 from audit_log where action like 'complaint%' and branch_id is not distinct from $1", [branch])).rows.length;
    await reviews.answerComplaint(admin(), { id: (await reviews.readComplaints(admin())).find((c) => c.subject === "outside")!.id, status: "progress", resolution: "" });
    expect([await log(ROMA), await log(null)]).toEqual([0, 1]);
  });
});

describe("Google and private messages", () => {
  test("the reminder comes an hour after the order, when the shop wants it", async () => {
    expect(await myNews()).not.toContain("feed.rate");
    await setLink();
    expect((await myNews()).filter((n) => n === "feed.rate")).toHaveLength(1); // Panonika has no link
    expect((await myOrder(ANA, order(1)))?.shop.google).toBe(true);
    await db.exec(`update orders set closed_at = now() - interval '59 minutes' where id = '${order(1)}'`);
    expect(await myNews()).not.toContain("feed.rate");
    await db.exec(`update orders set closed_at = now() - interval '3 hours' where id = '${order(1)}'`);
    await setLink(LINK, "");
    expect(await myNews()).not.toContain("feed.rate");
  });
  test("it works only while it is paid and switched on", async () => {
    await setLink();
    const open = async () => { const r = await reviews.readShopReviews(ROMA); return [r.google, r.link]; };
    expect(await open()).toEqual([true, LINK]);
    await db.exec(`insert into shop_billing (branch_id, functions_off) values ('${ROMA}', '{google}') on conflict (branch_id) do update set functions_off = '{google}'`);
    expect(await open()).toEqual([false, ""]);
    await expect(write()).rejects.toEqual(refused("venue.goneTitle"));
    await reviews.countVisit({ slug: "pizzeria-roma", what: "rate" });
    expect([(await reviews.readGoogle(me.vlasnik, ROMA)).seen, await myNews()]).toEqual([0, expect.not.arrayContaining(["feed.rate"])]);
    await expect(write({ slug: "nema" })).rejects.toEqual(refused("venue.goneTitle"));
  });
  test("visits are counted, and only the owner reads a message", async () => {
    for (const what of ["rate", "rate", "google"] as const) await reviews.countVisit({ slug: "pizzeria-roma", what });
    await write({ sender: "Test", phone: "061 555 009" }); await write({ website: "https://zlo.ba" });
    const g = await reviews.readGoogle(me.vlasnik, ROMA);
    expect([g.seen, g.went, g.month, g.messages.map((m) => [m.name, m.phone, m.text])]).toEqual([2, 1, 1, [["Test", "061 555 009", "Sve je bilo dobro."]]]);
    expect([(await reviews.readGoogle(admin(), ROMA)).messages, (await unreadNews(me.vlasnik, [ROMA])).get(ROMA)!.n - ((await unreadNews(me.konobar, [ROMA])).get(ROMA)?.n ?? 0)]).toEqual([[], 1]);
    const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sarajevo", year: "numeric", month: "2-digit" }).format(new Date());
    expect((await readUse(admin(), ROMA, month)).find((u) => u.service === "reviews")?.n).toBe(1);
  });
});

describe("rights in PostgreSQL", () => {
  test("a manager answers reviews and changes the link, but does not read private messages", async () => {
    await review(1); await setLink(); await write();
    expect([await as("menadzer", "select id from reviews"), await as("menadzer", "update google_reviews set remind = false"), await as("menadzer", "select id from feedback")]).toEqual([1, 1, 0]);
  });
  test("who may read and change what", async () => {
    await review(1, "3"); await complain(1); await setLink(); await write(); await reviews.countVisit({ slug: "pizzeria-roma", what: "rate" });
    const people = ["visitor", "konobar", "vlasnik", "klopa.admin", Object.keys(me).find((k) => !["vlasnik", "konobar", "klopa.admin"].includes(k) && k.endsWith(".vlasnik"))!];
    const one = async (query: string) => { const list = []; for (const p of people) list.push(await as(p, query)); return list; };
    expect(people[4]).toBeTruthy();
    expect(await one("select id, name, stars from reviews")).toEqual([1, 0, 1, 1, 0]);
    expect((await one("select customer_id from reviews"))).toEqual(Array(5).fill("42501"));
    expect((await one("select order_id from reviews"))[0]).toBe("42501");
    expect(await one("update reviews set reply = 'Hvala', replied_at = now()")).toEqual(["42501", 0, 1, 1, 0]);
    expect(await one("update reviews set stars = 5")).toEqual(Array(5).fill("42501"));
    expect(await one("delete from reviews")).toEqual(Array(5).fill("42501"));
    expect(await one("select id from complaints")).toEqual(["42501", 0, 1, 1, 0]);
    expect(await one("update complaints set status = 'progress'")).toEqual(["42501", 0, 0, 1, 0]);
    expect(await one("select id from feedback")).toEqual(["42501", 0, 1, 0, 0]);
    expect(await one("select link from google_reviews")).toEqual([1, 0, 1, 1, 0]);
    expect(await one("update google_reviews set link = ''")).toEqual(["42501", 0, 1, 1, 0]);
    expect(await one("select n from shop_counts")).toEqual(["42501", 0, 1, 1, 0]);
    for (const table of ["reviews", "complaints", "feedback", "shop_counts"]) expect(await one(`insert into ${table} (branch_id) values ('${ROMA}')`)).toEqual(Array(5).fill("42501"));
  });
  test("a suspended shop shows no reviews", async () => {
    await review(1); await setLink();
    await db.exec(`update branches set status = 'suspended' where id = '${ROMA}'`);
    expect([await as("visitor", "select id from reviews"), await as("visitor", "select link from google_reviews")]).toEqual([0, 0]);
  });
});
