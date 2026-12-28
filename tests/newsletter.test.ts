import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { firstDetails } from "@/core/customer";
import { NEWS_A_DAY, NEWS_STEP, newsletter } from "@/core/newsletter";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The newsletter with the real server code and a real database. Only Resend is imitated. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "admin.localhost:3000" }), cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
const n = await import("@/server/newsletter"), { POST } = await import("@/app/api/v1/newsletter/[key]/route"), { Refused, NotAllowed } = await import("@/server/accounts"), { asMember } = await import("@/db");

const INBOX = "test.inbox@example.com", ID = "00000000-0000-4000-8000-0000000e0001", ROMA = "00000000-0000-4000-8000-000000000101";
type Sent = { headers: Record<string, string>; body: { to: string[]; subject: string; text: string; html: string; headers?: Record<string, string> } };
let db: PGlite, empty: Blob, sent: Sent[], fail: boolean, admin: string, owner: string;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  sent = [];
  fail = false;
  vi.stubEnv("RESEND_API_KEY", "re_only_for_this_test");
  vi.stubEnv("EMAIL_TEST_INBOX", INBOX);
  vi.stubEnv("WEB_URL", "https://klopa.example");
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  vi.stubGlobal("fetch", async (_: string, o: RequestInit) => { if (fail) return Response.json({ name: "daily_quota_exceeded" }, { status: 429 }); sent.push({ headers: o.headers as Record<string, string>, body: JSON.parse(String(o.body)) }); return Response.json({ id: "1" }); });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const who = async (name: string) => (await db.query<{ id: string }>("select id from users where username = $1", [name])).rows[0].id;
  [admin, owner] = [await who("klopa.admin"), await who("roma.vlasnik")];
  await db.exec("update customers set news_at = null");
}, 30_000);
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** A customer. Returns the secret of the link. */
let phones = 100_000;
const person = async (email: string, { news = true, lang = "bs", disabled = false } = {}) => {
  const id = crypto.randomUUID(), phone = `061${++phones}`;
  await db.query("insert into users (id, name, email, email_verified, disabled) values ($1, 'Ana Test', $2, true, $3)", [id, email, disabled]);
  return (await db.query<{ news_key: string }>("insert into customers (user_id, phone, phone_key, lang, news_at) values ($1, $2, $2, $3, $4) returning news_key", [id, phone, lang, news ? new Date() : null])).rows[0].news_key;
};
const crowd = async (count: number) => { for (let i = 0; i < count; i++) await person(`test.inbox+${i}@example.com`); };
const write = (change = {}) => n.saveNewsletter(admin, newsletter.parse({ id: ID, nlTitle: "Novosti iz Klope", nlText: "Prvi pasus.\n\nDrugi <b>pasus</b>\nnovi red.", ...change }));
const all = async () => { await n.startNewsletter(admin, { id: ID }); let step; do step = await n.continueNewsletter(admin, { id: ID }); while (step.left && !step.stopped); return step; };
const no = (text: ConstructorParameters<typeof Refused>[0]) => new Refused(text);

describe("who gets it", () => {
  test("only who agreed, is not turned off and can get emails, each once", async () => {
    await person("test.inbox+ana@example.com");
    await person("test.inbox+ne@example.com", { news: false });
    await person("test.inbox+off@example.com", { disabled: true });
    await person("izmisljena@example.com");
    await write();
    expect(await n.readNewsletters(admin)).toMatchObject({ agreed: 2, reached: 1, leftToday: NEWS_A_DAY });
    expect(await all()).toEqual({ left: 0 });
    expect(await n.continueNewsletter(admin, { id: ID })).toEqual({ left: 0 });
    expect(sent.map((s) => s.body.to)).toEqual([[INBOX]]);
    expect((await n.readNewsletters(admin)).list[0]).toMatchObject({ started: true, got: 1, waits: 0 });
  });
  test("offers of shops are not a yes to the newsletter, and nothing is chosen in advance", () => {
    const typed = { name: "Ana Test", phone: "061 555 001" };
    expect(firstDetails.parse({ ...typed, offers: "on" }).news).toBe(false);
    expect(firstDetails.parse({ ...typed, news: "on" })).toMatchObject({ offers: false, news: true });
  });
  test("nobody agreed: it stays a draft", async () => {
    await write();
    await expect(n.startNewsletter(admin, { id: ID })).rejects.toEqual(no("nl.nobody"));
    expect((await n.readNewsletters(admin)).list[0].started).toBe(false);
  });
});

describe("the email", () => {
  test("paragraphs, a button, the reason and two ways to stop it; what Admin wrote is only text", async () => {
    const key = await person(INBOX);
    await write({ nlShop: ROMA });
    await all();
    const { body, headers } = sent[0];
    expect(body.subject).toBe("Novosti iz Klope");
    expect(body.html).toContain("Drugi &lt;b&gt;pasus&lt;/b&gt;<br>novi red.");
    for (const x of ["https://klopa.example/shop/pizzeria-roma", `https://klopa.example/newsletter/${key}`, "jer ste u Klopi uključili newsletter"]) { expect(body.html).toContain(x); expect(body.text).toContain(x); }
    expect(body.headers).toEqual({ "List-Unsubscribe": `<https://klopa.example/api/v1/newsletter/${key}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
    expect(headers["Idempotency-Key"]).toMatch(new RegExp(`^newsletter/${ID}/`));
  });
  test("English for who uses English, Bosnian when there is no English", async () => {
    await person(INBOX, { lang: "en" });
    await write({ nlTitleEn: "News from Klopa", nlTextEn: "Something new for you." });
    await all();
    expect(sent[0].body.subject).toBe("News from Klopa");
    expect(sent[0].body.text).toContain("Unsubscribe");
    const second = "00000000-0000-4000-8000-0000000e0002";
    await write({ id: second });
    await n.startNewsletter(admin, { id: second });
    await n.continueNewsletter(admin, { id: second });
    expect(sent[1].body.subject).toBe("Novosti iz Klope");
    expect(newsletter.safeParse({ id: ID, nlTitle: "Naslov", nlText: "Dovoljno teksta", nlTitleEn: "Only a title" }).error?.issues[0].path).toEqual(["nlEnglish"]);
  });
  test("a test goes only to the shared inbox and starts nothing", async () => {
    await write({ nlTitleEn: "News from Klopa", nlTextEn: "Something new for you." });
    await n.testNewsletter(admin, { id: ID });
    expect(sent.map((s) => s.body.subject)).toEqual(["[Proba] Novosti iz Klope", "[Test] News from Klopa"]);
    expect((await n.readNewsletters(admin)).list[0]).toMatchObject({ started: false, got: 0 });
  });
});

describe("stopping it", () => {
  const post = (key: string) => POST(new Request("http://x", { method: "POST" }), { params: Promise.resolve({ key }) });
  test("the button of the mail program stops it at once, and a wrong link says nothing", async () => {
    const key = await person(INBOX), other = await person("test.inbox+b@example.com");
    expect([await n.newsByKey(key), await n.newsByKey(ID)]).toEqual([true, null]);
    for (const x of [key, ID, "test", "' or 1=1"]) expect((await post(x)).status).toBe(200);
    expect([await n.newsByKey(key), await n.newsByKey(other)]).toEqual([false, true]);
  });
  test("who stops while it is being sent gets nothing more", async () => {
    await crowd(NEWS_STEP + 2);
    await write();
    await n.startNewsletter(admin, { id: ID });
    expect(await n.continueNewsletter(admin, { id: ID })).toEqual({ left: 2 });
    await db.exec("update customers set news_at = null");
    expect(await n.continueNewsletter(admin, { id: ID })).toEqual({ left: 0 });
    expect(sent).toHaveLength(NEWS_STEP);
  });
});

describe("sending", () => {
  test("not more than the limit of a day, and the rest the next day", async () => {
    await crowd(NEWS_A_DAY + 1);
    await write();
    expect(await all()).toEqual({ left: 1, stopped: "tomorrow" });
    expect(sent).toHaveLength(NEWS_A_DAY);
    await db.exec("update newsletter_receivers set sent_at = sent_at - interval '25 hours'; delete from rate_limits");
    expect(await n.continueNewsletter(admin, { id: ID })).toEqual({ left: 0 });
    expect(new Set(sent.map((s) => s.headers["Idempotency-Key"])).size).toBe(NEWS_A_DAY + 1);
  }, 30_000);
  test("a failure stops it, nobody is lost, and it continues later", async () => {
    await crowd(3);
    await write();
    fail = true;
    expect(await all()).toEqual({ left: 3, stopped: "failed" });
    fail = false;
    expect(await n.continueNewsletter(admin, { id: ID })).toEqual({ left: 0 });
    expect(sent).toHaveLength(3);
  });
  test("two open pages never send twice", async () => {
    await crowd(6);
    await write();
    await n.startNewsletter(admin, { id: ID });
    await expect(n.startNewsletter(admin, { id: ID })).rejects.toEqual(no("nl.started"));
    await Promise.all([n.continueNewsletter(admin, { id: ID }), n.continueNewsletter(admin, { id: ID })]);
    expect(new Set(sent.map((s) => s.headers["Idempotency-Key"])).size).toBe(6);
    expect(sent).toHaveLength(6);
  });
  test("after sending nobody changes or deletes it, a draft can be both", async () => {
    await person(INBOX);
    await write();
    await write({ nlTitle: "Novi naslov" });
    expect((await n.readNewsletters(admin)).list).toMatchObject([{ title: "Novi naslov" }]);
    await all();
    await expect(write({ nlTitle: "Kasnije" })).rejects.toEqual(no("nl.started"));
    await expect(n.deleteNewsletter(admin, { id: ID })).rejects.toEqual(no("nl.started"));
    expect(sent[0].body.subject).toBe("Novi naslov");
  });
  test("without the key only drafts work", async () => {
    await person(INBOX);
    vi.stubEnv("RESEND_API_KEY", "");
    await write();
    expect((await n.readNewsletters(admin)).on).toBe(false);
    for (const work of [n.testNewsletter, n.startNewsletter, n.continueNewsletter]) await expect(work(admin, { id: ID })).rejects.toEqual(no("nl.off"));
  });
});

test("only Admin: an owner can neither write, send nor read it", async () => {
  await person(INBOX);
  await write();
  for (const work of [() => n.readNewsletters(owner), () => n.saveNewsletter(owner, newsletter.parse({ id: ID, nlTitle: "Naslov", nlText: "Dovoljno teksta" })), () => n.deleteNewsletter(owner, { id: ID }), () => n.testNewsletter(owner, { id: ID }), () => n.startNewsletter(owner, { id: ID }), () => n.continueNewsletter(owner, { id: ID })]) await expect(work()).rejects.toThrow(NotAllowed);
  for (const table of ["newsletters", "newsletter_receivers"] as const) await expect(asMember(owner, (tx) => tx.selectFrom(table).selectAll().execute())).rejects.toThrow(/permission denied/);
  await expect(asMember(admin, (tx) => tx.selectFrom("customers").select("news_key").execute())).rejects.toThrow(/permission denied/);
  expect(sent).toEqual([]);
});
