import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { emailKey, emailLine, inboxOf } from "@/config/email";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The sign-in code by email, with the real server code. Only Resend is imitated. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000" }),
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => jar.set(name, value), getAll: () => [], delete: (name: string) => jar.delete(name) }),
}));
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

describe("the sign-in code by email", () => {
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
  test("nobody else gets an email: invented addresses see the code", async () => {
    for (const email of ["ana@example.com", "xtest.inbox@example.com", "test.inbox@example.com.evil.example", "test.inbox+a@other.example"]) expect(await askForCode(email)).toMatch(/^\d{6}$/);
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

test("the settings, and a line for the log without any value", () => {
  expect(emailKey(KEY)).toMatchObject({ inbox: INBOX });
  expect(emailKey({ RESEND_API_KEY: ` "${KEY.RESEND_API_KEY}" `, EMAIL_TEST_INBOX: ` ${INBOX} ` })).toMatchObject({ key: KEY.RESEND_API_KEY, inbox: INBOX });
  const wrong = [{}, { ...KEY, RESEND_API_KEY: "" }, { ...KEY, EMAIL_TEST_INBOX: "" }, { ...KEY, EMAIL_TEST_INBOX: "a+b@example.com" }, { RESEND_API_KEY: INBOX, EMAIL_TEST_INBOX: KEY.RESEND_API_KEY }];
  for (const env of wrong) { expect(emailKey(env)).toBeNull(); expect(inboxOf(INBOX, env)).toBeNull(); expect(emailLine(env)).toMatch(/^Emails are off/); }
  for (const env of [KEY, ...wrong]) expect(emailLine(env)).not.toMatch(/example\.com|re_only/);
});
