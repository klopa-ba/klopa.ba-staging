import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { emailKey, emailLine, inboxOf } from "@/config/email";
import { guestBooking } from "@/core/bookings";
import { dayPlus, localTime, moment } from "@/core/hours";
import { onlineOrder } from "@/core/order-input";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Emails to guests, with the real server code. Only Resend is imitated. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000" }),
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => jar.set(name, value), getAll: () => [], delete: (name: string) => jar.delete(name) }),
}));
/** The decision of the owners: codes are on the screen now, and by email before real customers. */
const screen = vi.hoisted(() => ({ on: true }));
vi.mock("@/config/sign-in", () => ({ get CODE_ON_SCREEN() { return screen.on; } }));
const waiting: (() => Promise<unknown>)[] = [];
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (run: () => Promise<unknown>) => { waiting.push(run); } }));
/** What Next.js does when the page has answered. */
const answered = async () => { for (const run of waiting.splice(0)) await run(); };
const shop = await import("@/server/orders"), { orderOnline } = await import("@/server/customer-orders"), { chooseTables, refuseBooking } = await import("@/server/bookings"), { reserve } = await import("@/server/guest-bookings"), { asMember } = await import("@/db");
const { askForCode, signInWithCode } = await import("@/server/customer"), { Refused } = await import("@/server/accounts");

const KEY = { RESEND_API_KEY: "re_only_for_this_test", EMAIL_TEST_INBOX: "Test.Inbox@example.com" }, INBOX = "test.inbox@example.com";
type Sent = { url: string; headers: Record<string, string>; body: { from: string; to: string[]; subject: string; text: string; html: string } };
let db: PGlite, empty: Blob, sent: Sent[], answer: () => Response, log: string[];
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  screen.on = true;
  waiting.length = 0;
  sent = [];
  log = [];
  answer = () => Response.json({ id: "1" });
  for (const [k, v] of Object.entries(KEY)) vi.stubEnv(k, v);
  db = await PGlite.create({ loadDataDir: empty });
  const store = globalThis as Record<string, unknown>;
  store.klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  delete store.klopaAuth;
  vi.stubGlobal("fetch", async (url: string, o: RequestInit) => { sent.push({ url, headers: o.headers as Record<string, string>, body: JSON.parse(String(o.body)) }); return answer(); });
  vi.spyOn(console, "error").mockImplementation((...x) => { log.push(x.join(" ")); });
}, 30_000);
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const codeIn = (mail: Sent) => mail.body.subject.match(/\d{6}/)![0], notSent = new Refused("login.notSent");

describe("the sign-in code on the screen", () => {
  test("nobody gets an email for it, also not the shared inbox", async () => {
    for (const email of [INBOX, "test.inbox+ana@example.com", "ana@example.com"]) {
      const code = await askForCode(email);
      expect(code).toMatch(/^\d{6}$/);
      expect(await signInWithCode({ email, code: code! })).toMatchObject({ ready: false });
    }
    expect(sent).toEqual([]);
  });
  test("an account with Google does not open with it, also not with the address of the shared inbox", async () => {
    const { id } = await signInWithCode({ email: INBOX, code: (await askForCode(INBOX))! });
    await db.query("insert into credentials (id, account_id, provider_id, user_id) values (gen_random_uuid(), '1', 'google', $1)", [id]);
    await expect(askForCode(INBOX)).rejects.toEqual(new Refused("login.useGoogle"));
  });
});

describe("the sign-in code by email, for later", () => {
  beforeEach(() => { screen.on = false; });
  test("the shared inbox gets it, the screen does not, and it signs in", async () => {
    expect(await askForCode(INBOX)).toBeUndefined();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ url: "https://api.resend.com/emails", headers: { Authorization: `Bearer ${KEY.RESEND_API_KEY}` }, body: { to: [INBOX] } });
    const code = codeIn(sent[0]);
    expect(sent[0].body.text).toContain(code);
    expect(sent[0].body.html).toContain(code);
    expect(sent[0].body.subject).toContain("vaš kod");
    expect(await signInWithCode({ email: INBOX, code })).toMatchObject({ ready: false });
  });
  test("a name after + is another guest in the same inbox", async () => {
    jar.set("lang", "en");
    const ids = [];
    for (const email of ["test.inbox+ana@example.com", "test.inbox+edin@example.com"]) {
      expect(await askForCode(email)).toBeUndefined();
      expect(sent.at(-1)!.body.to).toEqual([INBOX]);
      expect(sent.at(-1)!.body.text).toContain(email);
      ids.push((await signInWithCode({ email, code: codeIn(sent.at(-1)!) })).id);
    }
    expect(new Set(ids).size).toBe(2);
  });
  test("nobody else gets an email, and nobody sees the code", async () => {
    for (const email of ["ana@example.com", "xtest.inbox@example.com", "test.inbox@example.com.evil.example", "test.inbox+a@other.example"]) await expect(askForCode(email)).rejects.toEqual(notSent);
    expect(sent).toEqual([]);
  });
  test("when the email fails, the code is not shown and the log keeps the secrets", async () => {
    answer = () => Response.json({ name: "validation_error", message: `Only to ${INBOX}` }, { status: 403 });
    await expect(askForCode(INBOX)).rejects.toEqual(notSent);
    vi.stubGlobal("fetch", async () => { throw new TypeError(`no connection ${KEY.RESEND_API_KEY}`); });
    await expect(askForCode(INBOX)).rejects.toEqual(notSent);
    expect(log).toHaveLength(2);
    expect(log.join()).toContain("403 validation_error");
    expect(log.join()).not.toMatch(/example\.com|re_only|\d{6}/);
  });
  test("nobody can use up all emails of the day at once", async () => {
    for (let n = 0; n < 15; n++) await askForCode(`test.inbox+${n}@example.com`);
    await expect(askForCode("test.inbox+last@example.com")).rejects.toEqual(notSent);
    expect(sent).toHaveLength(15);
  });
  test("accounts of staff get no code", async () => {
    await db.query("update users set email = $1 where username = 'roma.konobar'", [INBOX]);
    await expect(askForCode(INBOX)).rejects.toEqual(new Refused("login.staff"));
    expect(sent).toEqual([]);
  });
});

describe("answers to orders and reservations", () => {
  const branch = "00000000-0000-4000-8000-000000000101", ANA = "00000000-0000-4000-8000-0000000a0001", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`, TODAY = localTime(new Date()).day;
  const ana = { id: ANA, name: "Ana Test", phone: "061 555 001", phoneKey: "061555001" };
  let waiter: string;
  beforeEach(async () => {
    vi.stubEnv("WEB_URL", "https://klopa.example");
    vi.useFakeTimers({ toFake: ["Date"], now: moment(TODAY, 12 * 60 + 10) });
    await db.exec(`delete from orders; delete from bookings; delete from closed_days; delete from opening_hours where branch_id = '${branch}'; update order_rules set workflow = 'full' where branch_id = '${branch}';
      insert into opening_hours (branch_id, weekday, opens, closes) select '${branch}', d, '10:00', '23:00' from generate_series(0, 6) d;
      insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'test.inbox+ana@example.com', true); insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001')`);
    waiter = (await db.query<{ id: string }>("select id from users where username = 'roma.konobar'")).rows[0].id;
  });
  afterEach(() => { vi.useRealTimers(); });
  const order = async (change = {}) => {
    const { price } = (await db.query<{ price: number }>("select price from dishes where id = $1", [id(3001)])).rows[0];
    return orderOnline(ana, onlineOrder.parse({ slug: "pizzeria-roma", once: crypto.randomUUID(), lines: JSON.stringify([{ dish: id(3001), qty: 1, choices: { [id(4001)]: [id(5001)] }, without: [], note: "" }]), total: String(price), ...change }));
  };
  const accept = (o: string) => shop.acceptOrder(waiter, { branch, id: o, minutes: 20 }), step = (o: string, status: "accepted" | "preparing" | "ready") => shop.stepOrder(waiter, { branch, id: o, status });
  const subjects = () => sent.map((s) => s.body.subject.split(":")[0]);

  test("an order: one receipt with the time, the food and the sum, and nothing for later steps", async () => {
    const o = await order();
    await accept(o);
    expect(sent).toEqual([]); // the page of the waiter does not wait for it
    await step(o, "accepted"); // the kitchen was faster than the email
    await answered();
    expect(sent[0].body).toMatchObject({ to: [INBOX], subject: expect.stringMatching(/^Narudžba je prihvaćena: Pizzeria Roma, K-\d+$/) });
    for (const x of ["12:30", "1 × Margarita", "Za platiti, gotovinom: ", "a ne fiskalni račun"]) expect(sent[0].body.text).toContain(x);
    expect(sent[0].body.html).toContain(`https://klopa.example/order/${o}`);
    await step(o, "preparing"); await answered();
    await shop.failOrder(waiter, { branch, id: o, reason: "absent", reason_text: "", missing: [], off: false } as Parameters<typeof shop.failOrder>[1]); await answered();
    expect(subjects()).toEqual(["Narudžba je prihvaćena"]);
  });
  test("the receipt of a delivery shows every part of the sum", async () => {
    const o = await order();
    await db.query("update orders set channel = 'delivery', address = 'Izmišljena 1', lat = 44.5, lng = 18.6, zone = 1, fee = 200, code = 'PROBA', code_cut = 100, total = total + 100 where id = $1", [o]);
    await accept(o); await answered();
    const { total } = (await db.query<{ total: number }>("select total from orders where id = $1", [o])).rows[0], food = total - 100, km = (n: number) => `${(n / 100).toFixed(2).replace(".", ",")} KM`;
    expect(sent[0].body.text).toMatch(new RegExp(`1 × Margarita.*: ${km(food)}\\nDostava: 2,00 KM\\nKod PROBA: −1,00 KM\\nZa platiti, gotovinom: ${km(total)}`));
    expect(sent[0].body.text).toContain("Dostava: Izmišljena 1");
  });
  test("an order for later says the day, and never only today", async () => {
    await accept(await order({ at: String(moment(TODAY, 18 * 60)) })); await answered();
    expect(sent[0].body.text).toMatch(/Očekivano spremno: \d+\.\d+\., [a-zčćšđž]+ · 18:00/);
  });
  test("with three steps, accepting is also one email", async () => {
    await db.exec(`update order_rules set workflow = 'simple', screens = '{}' where branch_id = '${branch}'`);
    const o = await order();
    await accept(o); await answered(); await step(o, "preparing"); await answered();
    expect(subjects()).toEqual(["Narudžba je prihvaćena"]);
  });
  test("a refused order says why, in the language of the guest, and what the shop wrote is only text", async () => {
    jar.set("lang", "en");
    const o = await order();
    await shop.rejectOrder(waiter, { branch, id: o, reason: "other", reason_text: "<b>Nema</b> struje", missing: [], off: false });
    await answered();
    expect(subjects()).toEqual(["The venue could not accept your order"]);
    expect(sent[0].body.html).toContain("&lt;b&gt;Nema&lt;/b&gt; struje");
  });
  test("a step that did not happen sends nothing, and a failed email changes nothing", async () => {
    const o = await order();
    await accept(o);
    await db.query("update orders set status = 'cancelled' where id = $1", [o]);
    await answered();
    expect(sent).toEqual([]);
    const second = await order();
    answer = () => Response.json({ name: "daily_quota_exceeded" }, { status: 429 });
    await accept(second); await answered();
    expect((await db.query("select status from orders where id = $1", [second])).rows).toEqual([{ status: "accepted" }]);
  });
  test("a guest with an invented address gets no email, and without the key nothing is even prepared", async () => {
    await db.exec(`update users set email = 'ana@example.com' where id = '${ANA}'`);
    await accept(await order()); await answered();
    vi.stubEnv("RESEND_API_KEY", "");
    await accept(await order());
    expect([sent, waiting]).toEqual([[], []]);
  });

  let phones = 0;
  const book = (change = {}) => reserve(guestBooking.parse({ slug: "pizzeria-roma", at: moment(dayPlus(TODAY, 1), 19 * 60), guests: 2, name: "Ana Test", phone: `061 ${200_000 + ++phones}`, email: "Test.Inbox+Ana@example.com", tables: [], ...change }));
  const last = async () => (await db.query<{ id: string }>("select id from bookings order by created_at desc limit 1")).rows[0].id;
  test("a reservation: confirmed, or not possible with the reason", async () => {
    await book(); await answered();
    expect(sent).toEqual([]); // it waits for the shop
    await chooseTables(waiter, { branch, id: await last(), tables: ["t1"], confirm: true }); await answered();
    await refuseBooking(waiter, { branch, id: await last(), reason: "closed" }); await answered();
    expect(subjects()).toEqual(["Rezervacija je potvrđena", "Rezervacija nije moguća"]);
    expect(sent[0].body.text).toContain("19:00, 2 gosta");
    expect(sent[1].body.text).toContain("Tada ne radimo");
  });
  test("without an email, or with an invented one, nothing is sent", async () => {
    await db.exec(`update booking_rules set auto = true where branch_id = '${branch}'`);
    for (const email of ["", "ana@example.com"]) expect((await book({ email })).status).toBe("confirmed");
    await answered();
    expect(sent).toEqual([]);
    await book(); await answered();
    expect(subjects()).toEqual(["Rezervacija je potvrđena"]);
    expect(guestBooking.safeParse({ slug: "x", at: 1, guests: 2, name: "Ana", phone: "061 555 001", tables: [], email: "no" }).success).toBe(false);
  });
  test("the shop cannot read the address, and it is forgotten 30 days after the visit", async () => {
    await book();
    await expect(asMember(waiter, (tx) => tx.selectFrom("bookings").select("email").execute())).rejects.toThrow(/permission denied/);
    vi.setSystemTime(Date.now() + 32 * 24 * 60 * 60_000);
    await book({ at: moment(dayPlus(TODAY, 33), 19 * 60), email: "" });
    expect((await db.query("select 1 from bookings where email <> ''")).rows).toEqual([]);
  });
});

test("the settings, and a line for the log without any value", () => {
  expect(emailKey(KEY)).toMatchObject({ inbox: INBOX });
  expect(emailKey({ RESEND_API_KEY: ` "${KEY.RESEND_API_KEY}" `, EMAIL_TEST_INBOX: ` ${INBOX} ` })).toMatchObject({ key: KEY.RESEND_API_KEY, inbox: INBOX });
  const wrong = [{}, { ...KEY, RESEND_API_KEY: "" }, { ...KEY, EMAIL_TEST_INBOX: "" }, { ...KEY, EMAIL_TEST_INBOX: "a+b@example.com" }, { RESEND_API_KEY: INBOX, EMAIL_TEST_INBOX: KEY.RESEND_API_KEY }];
  for (const env of wrong) { expect(emailKey(env)).toBeNull(); expect(inboxOf(INBOX, env)).toBeNull(); expect(emailLine(env)).toMatch(/^Emails are off/); }
  for (const env of [KEY, ...wrong]) expect(emailLine(env)).not.toMatch(/example\.com|re_only/);
});
