import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { changedSuggestion, cleanPath, handSuggestion, newSuggestion, planText, showLink, slugIn } from "@/core/suggestions";
import { CHANGES } from "@/i18n/changes";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The light bulb and the list in Admin, with the real server code. */
let host = "localhost:3000";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host }), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
/** Who is signed in. */
let admin: { id: string; name: string } | null = null, member: { roles: { role: string; branch_id: string | null; business_id: string }[] } | null = null;
vi.mock("@/server/access", () => ({ getAdmin: async () => admin, getMember: async () => member, getCustomer: async () => null }));
// Outside of a page React does not remember between calls.
const s = await import("@/server/suggestions"), { readNews } = await import("@/server/overview"), { switchSetting } = await import("@/server/settings"), { NotAllowed, Refused } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", ROMA_FIRM = "00000000-0000-4000-8000-000000000001";
let db: PGlite, empty: Blob, me: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
  host = "localhost:3000"; admin = null; member = null;
}, 30_000);

const form = (more: Record<string, string> = {}) => ({ once: randomUUID(), target: "element", place: "Početna › Dugme “Traži”", path: "/shop/pizzeria-roma?q=061555001", selector: "body > main > button", code: "<button>", width: "375", height: "812", sgName: "Omer Test", sgType: "look", sgPriority: "high", sgText: "Veće dugme", sgWhy: "", ...more });
const send = (more: Record<string, string> = {}) => s.sendSuggestion(newSuggestion.parse(form(more)));
const boss = () => me["klopa.admin"], list = (f: Partial<Parameters<typeof s.readSuggestions>[1]> = {}) => s.readSuggestions(boss(), { status: "open", q: "", ...f });
const save = (id: string, more: Record<string, string> = {}) => s.changeSuggestion(boss(), changedSuggestion.parse({ id, sgType: "look", sgPriority: "high", sgText: "Veće dugme", sgWhy: "", sgStatus: "new", sgOutcome: "", ...more }));

describe("with the light bulb", () => {
  test("a guest writes one, with the side, the shop and the page", async () => {
    await send();
    expect((await list()).list).toMatchObject([{ number: 1, portal: "web", viewer: "guest", shop: "Pizzeria Roma", url: "http://localhost:3000/shop/pizzeria-roma", author: "Omer Test", known: false, width: 375, status: "new" }]);
  });
  test("a shop: the role in the open shop counts", async () => {
    host = "business.localhost:3000";
    member = { roles: [{ role: "manager", branch_id: randomUUID(), business_id: randomUUID() }, { role: "waiter", branch_id: ROMA, business_id: ROMA_FIRM }] };
    await send({ path: "/shop/pizzeria-roma/menu" });
    expect((await list()).list[0]).toMatchObject({ portal: "business", viewer: "waiter" });
  });
  test("Admin: the name of the account counts, not the typed one", async () => {
    host = "admin.localhost:3000"; admin = { id: boss(), name: "Admin Test" };
    await send({ sgName: "Somebody Else", path: "/shops" });
    expect((await list()).list[0]).toMatchObject({ portal: "admin", viewer: "admin", author: "Admin Test", known: true });
  });
  test("a second tap does not save twice", async () => {
    const once = randomUUID();
    await send({ once }); await send({ once });
    expect((await list()).found).toBe(1);
  });
  test("nothing is saved while the switch is off", async () => {
    await switchSetting(boss(), { name: "suggestions", on: false });
    await expect(send()).rejects.toEqual(new Refused("sg.isOff" as TextKey));
    expect((await list()).all).toBe(0);
  });
  test("too many at once are refused", async () => {
    for (let i = 0; i < 30; i++) await send();
    await expect(send()).rejects.toEqual(new Refused("error.tooMany" as TextKey));
  });
});

describe("in Admin", () => {
  test("every change and comment stays in the history", async () => {
    await send();
    const { id } = (await list()).list[0];
    await save(id, { sgStatus: "done", sgOutcome: "Dugme je veće" });
    await s.commentSuggestion(boss(), { id, sgComment: "Odlično" });
    expect((await list()).found).toBe(0);
    const [x] = (await list({ status: "done" })).list;
    expect(x.events.map((e) => [e.what, e.before, e.after, e.who])).toEqual([["status", "new", "done", "Admin Test"], ["outcome", "", "Dugme je veće", "Admin Test"], ["comment", "", "Odlično", "Admin Test"]]);
    await save(id, { sgStatus: "done", sgOutcome: "Dugme je veće" });
    expect((await list({ status: "done" })).list[0].events).toHaveLength(3); // nothing changed, no new line
  });
  test("a long description is saved whole, also with new lines at the limit", async () => {
    const long = "a\r\n".repeat(4999) + "bb"; // 10,000 characters for the person who writes
    await send({ sgText: long, sgWhy: long });
    const [x] = (await list()).list;
    expect([x.text.length, x.why.length]).toEqual([10_000, 10_000]);
    await save(x.id, { sgText: "Kratko", sgWhy: long, sgStatus: "done", sgOutcome: long });
    await s.commentSuggestion(boss(), { id: x.id, sgComment: "c".repeat(10_000) });
    expect((await list({ status: "done" })).list[0].outcome).toHaveLength(10_000);
    expect(newSuggestion.safeParse(form({ sgText: "a".repeat(10_001) })).success).toBe(false);
  });
  test("a done suggestion shows its version in the change log, until it is opened again", async () => {
    await send();
    const { id } = (await list()).list[0], newest = String(CHANGES.length), version = async () => (await list({ status: "all" })).list[0].version;
    await save(id, { sgStatus: "progress", sgVersion: newest });
    expect(await version()).toBeNull(); // not done yet
    await save(id, { sgStatus: "done", sgVersion: newest });
    expect(await s.doneSuggestions(boss())).toMatchObject([{ number: 1, portal: "web", text: "Veće dugme", version: CHANGES.length }]);
    expect(await s.doneSuggestions(me["roma.vlasnik"])).toEqual([]);
    await expect(save(id, { sgStatus: "done", sgVersion: String(CHANGES.length + 1) })).rejects.toBeInstanceOf(NotAllowed);
    await save(id, { sgStatus: "agreed", sgVersion: newest });
    expect(await s.doneSuggestions(boss())).toEqual([]);
    expect((await list()).list[0].events.filter((e) => e.what === "version").map((e) => [e.before, e.after])).toEqual([["", newest], [newest, ""]]);
  });
  test("a search for #1 finds only that number", async () => {
    for (let i = 0; i < 10; i++) await send();
    expect((await list({ q: "#1" })).list.map((x) => x.number)).toEqual([1]);
  });
  test("filters, search and counts", async () => {
    await send(); await send({ sgPriority: "low", sgType: "idea", sgText: "Čaj na početku" });
    await s.addSuggestion(boss(), handSuggestion.parse({ once: randomUUID(), portal: "business", sgPlace: "Kasa", sgType: "text", sgPriority: "medium", sgText: "Stanje umjesto Kasa" }));
    expect((await list({ priority: "low" })).found).toBe(1);
    expect((await list({ portal: "business" })).list[0]).toMatchObject({ place: "Kasa", known: true, url: "" });
    expect((await list({ q: "caj" })).found).toBe(1);
    expect((await list()).count).toEqual({ new: 3, agreed: 0, progress: 0, done: 0, rejected: 0 });
    expect(await s.countNewSuggestions(boss())).toBe(3);
  });
  test("deleting takes the history along", async () => {
    await send();
    const { id } = (await list()).list[0];
    await s.commentSuggestion(boss(), { id, sgComment: "Test" });
    await s.deleteSuggestion(boss(), { id });
    expect((await db.query("select 1 from suggestion_events")).rows).toEqual([]);
  });
  test("a shop reads nothing and changes nothing", async () => {
    await send();
    const owner = me["roma.vlasnik"], { id } = (await list()).list[0];
    expect((await s.readSuggestions(owner, { status: "all", q: "" })).all).toBe(0);
    expect(await s.countNewSuggestions(owner)).toBe(0);
    await expect(s.changeSuggestion(owner, changedSuggestion.parse({ id, sgType: "look", sgPriority: "low", sgText: "Test", sgStatus: "done" }))).rejects.toBeInstanceOf(NotAllowed);
    await expect(s.deleteSuggestion(owner, { id })).rejects.toBeInstanceOf(NotAllowed);
    await expect(s.commentSuggestion(owner, { id, sgComment: "Test" })).rejects.toThrow(/row-level security/);
    await expect(s.addSuggestion(owner, handSuggestion.parse({ once: randomUUID(), portal: "web", sgPlace: "Test", sgType: "text", sgPriority: "low", sgText: "Test" }))).rejects.toThrow(/row-level security/);
  });
  test("a visitor cannot go around the server, and history lines are never changed", async () => {
    const as = (role: string, query: string) => db.transaction(async (tx) => { await tx.query("select set_config('app.user_id', $1, true)", [boss()]); await tx.exec(`set local role ${role}`); await tx.query(query); });
    for (const table of ["suggestions", "suggestion_events"]) for (const role of ["anon", "authenticated"]) await expect(as(role, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    await expect(as("anon", `insert into suggestions (id, portal, target, place, author, type, priority, text) values (gen_random_uuid(), 'web', 'page', 'x', 'xx', 'look', 'low', 'xxx')`)).rejects.toThrow(/permission denied/);
    await expect(as("app_member", "update suggestion_events set after = 'x'")).rejects.toThrow(/permission denied/);
    await expect(as("app_member", "update suggestions set author = 'xx'")).rejects.toThrow(/permission denied/);
  });
});

describe("comments between Admins", () => {
  const second = "00000000-0000-4000-8000-0000000b0001";
  beforeEach(async () => { await db.exec(`insert into users (id, name, username, email, created_at) values ('${second}', 'Druga Test', 'druga.admin', 'druga.admin@example.com', now() - interval '1 day'); insert into platform_admins (user_id) values ('${second}'); delete from suggestions`); });
  const say = (who: string, id: string, sgComment: string) => s.commentSuggestion(who, { id, sgComment }), read = (who: string, f: Partial<Parameters<typeof s.readSuggestions>[1]> = {}) => s.readSuggestions(who, { status: "open", q: "", ...f });
  const last = async (id: string) => (await db.query<{ id: string }>("select id from suggestion_events where suggestion_id = $1 order by at desc limit 1", [id])).rows[0].id;
  const bell = async (who: string) => (await readNews(who)).filter((n) => n.title.startsWith("feed.sg"));

  test("a comment is new for the other one until it is read, and never for the writer", async () => {
    await send();
    const { id } = (await read(boss())).list[0];
    await say(boss(), id, "Prvi"); await say(boss(), id, "Drugi");
    expect((await read(boss())).list[0]).toMatchObject({ comments: 2, unread: 0 });
    const other = await read(second, { status: "unread" });
    expect(other).toMatchObject({ unread: 1, found: 1, list: [{ comments: 2, unread: 2, events: [{ fresh: true }, { fresh: true }] }] });
    const seen = await last(id);
    await say(boss(), id, "Treći"); // while the other one still reads
    await s.markSuggestionSeen(second, seen);
    expect((await read(second)).list[0]).toMatchObject({ comments: 3, unread: 1 });
    await s.markSuggestionSeen(second, await last(id));
    await s.markSuggestionSeen(second, seen); // an older window is closed later
    expect(await read(second, { status: "unread" })).toMatchObject({ unread: 0, found: 0 });
  });
  test("somebody new does not begin with old comments", async () => {
    await send();
    const { id } = (await read(boss())).list[0];
    await say(boss(), id, "Staro");
    await db.exec(`update users set created_at = now() + interval '1 second' where id = '${second}'`);
    expect((await read(second)).list[0].unread).toBe(0);
  });
  test("the last activity comes first, or the newest suggestion", async () => {
    for (let i = 0; i < 3; i++) await send();
    const [newest, , oldest] = (await read(boss(), { newest: true })).list;
    await say(second, oldest.id, "Hajde ovo");
    expect((await read(boss())).list[0].id).toBe(oldest.id);
    expect((await read(boss(), { newest: true })).list[0].id).toBe(newest.id);
  });
  test("the bell tells about new suggestions, comments and the status, but not about the own work", async () => {
    await send();
    const { id, number } = (await read(boss())).list[0];
    await say(boss(), id, "x".repeat(500));
    await save(id, { sgStatus: "done", sgPriority: "low" });
    expect((await bell(boss())).map((n) => n.title)).toEqual(["feed.sgNew"]);
    const [status, comment, idea] = await bell(second);
    expect([status, comment, idea]).toMatchObject([{ title: "feed.sgStatus", status: "done", n: number, fresh: true }, { title: "feed.sgComment", n: number, fresh: true, href: `/suggestions?status=all&q=%23${number}&open=talk` }, { title: "feed.sgNew" }]);
    expect(comment.text.length).toBeLessThan(200);
    await s.markSuggestionSeen(second, await last(id));
    expect((await bell(second)).map((n) => n.fresh)).toEqual([true, false, true]); // the comment was read in the list
  });
  test("a mark belongs to one Admin, and a shop has none", async () => {
    await send();
    const { id } = (await read(boss())).list[0];
    await say(boss(), id, "Test");
    await s.markSuggestionSeen(second, await last(id));
    await s.markSuggestionSeen(me["roma.vlasnik"], await last(id)); // sees no comment, so nothing is saved
    expect((await db.query("select 1 from suggestion_seen")).rows).toHaveLength(1);
    const as = (role: string, who: string, query: string) => db.transaction(async (tx) => { await tx.query("select set_config('app.user_id', $1, true)", [who]); await tx.exec(`set local role ${role}`); return (await tx.query(query)).rows; });
    expect(await as("app_member", boss(), "select * from suggestion_seen")).toEqual([]);
    expect(await as("app_member", second, "select * from suggestion_seen")).toHaveLength(1);
    await expect(as("app_member", boss(), `insert into suggestion_seen (user_id, suggestion_id) values ('${second}', '${id}')`)).rejects.toThrow(/row-level security/);
    await expect(as("anon", second, "select * from suggestion_seen")).rejects.toThrow(/permission denied/);
  });
});

describe("rules", () => {
  test("a rejection needs a reason", () => {
    const x = { id: randomUUID(), sgType: "look", sgPriority: "low", sgText: "Test", sgStatus: "rejected" };
    expect(changedSuggestion.safeParse(x).success).toBe(false);
    expect(changedSuggestion.safeParse({ ...x, sgOutcome: "Skupo" }).success).toBe(true);
  });
  test("a name or phone from a search is never saved in the address", () => {
    expect(cleanPath("/orders?q=061555001&only=open&shop=x#y")).toBe("/orders?only=open");
    expect(cleanPath("//other.site/x")).toBe("/");
    expect(cleanPath("https://other.site/x")).toBe("/");
    expect([slugIn("/shop/pizzeria-roma/menu"), slugIn("/as/pizzeria-roma"), slugIn("/shops")]).toEqual(["pizzeria-roma", "pizzeria-roma", null]);
  });
  test("long technical details are cut, not refused", () => {
    expect(newSuggestion.parse(form({ selector: "a".repeat(900), width: "abc" }))).toMatchObject({ selector: "a".repeat(600), width: null });
  });
  test("the text for a plan: by side, the important ones first", () => {
    const one = { number: 1, portal: "web" as const, place: "Meni", text: "Prvo\nDrugo", why: "", type: "look" as const, priority: "low" as const, status: "new" as const, outcome: "", version: null, author: "Omer", width: 375, url: "", code: "", selector: "", comments: [] }, w = (x: string) => x;
    const text = planText([one, { ...one, number: 2, priority: "high", comments: [{ who: "Ana", text: "Da" }] }, { ...one, number: 3, portal: "admin", version: 7 }], { title: "Plan", portal: w, type: w, priority: w, status: w, device: w, why: "Why", note: "Note", version: "Version", comment: "Comment", by: "By", link: "Link", code: "Code" });
    expect([...text.matchAll(/#(\d) /g)].map((m) => m[1])).toEqual(["2", "1", "3"]);
    expect(text).toContain("- Prvo / Drugo\n");
    expect(text).toContain("- Comment (Ana): Da");
    expect(text).toContain("- Version: 7\n");
    expect(showLink({ url: "http://x/", selector: "a > b" })).toBe("http://x/#suggestion=a%20%3E%20b");
  });
});
