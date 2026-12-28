import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { forgotName, resetByName } from "@/core/accounts";
import { firstDetails, resetByEmail } from "@/core/customer";
import { migrate, seed } from "../scripts/local-db";
import { LOCAL_PASSWORD, seedAccounts } from "../scripts/seed-accounts";

/* Forgotten password with the real server code and a real database. Only the browser and Resend are imitated. */
const browser = vi.hoisted(() => ({ address: "1.1.1.1", host: "business.localhost:3000", jar: new Map<string, string>() }));
vi.mock("server-only", () => ({}));
const imitated = vi.hoisted(() => () => ({
  headers: async () => new Headers({ host: browser.host, "x-real-ip": browser.address, cookie: [...browser.jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") }),
  cookies: async () => ({ getAll: () => [...browser.jar].map(([name, value]) => ({ name, value })), get: (name: string) => (browser.jar.has(name) ? { value: browser.jar.get(name) } : undefined), set: (name: string, value: string) => void (value ? browser.jar.set(name, value) : browser.jar.delete(name)), delete: (name: string) => browser.jar.delete(name) }),
}));
vi.mock("next/headers", imitated);
vi.mock("next/headers.js", imitated); // the name that Better Auth uses
vi.mock("next/cache", () => ({ refresh: () => {} }));
const waiting: (() => Promise<unknown>)[] = [];
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (run: () => Promise<unknown>) => { waiting.push(run); } }));
const answered = async () => { for (const run of waiting.splice(0)) await run(); };

const p = await import("@/server/password"), { Refused, setPassword, switchAccount } = await import("@/server/accounts"), { signIn } = await import("@/server/sign-in");
const { askForCode, saveFirstDetails, signInWithCode } = await import("@/server/customer"), { asMember } = await import("@/db"), { auth } = await import("@/server/auth"), actions = await import("@/server/actions");

const INBOX = "test.inbox@example.com", NEW = "nova-lozinka-2027", ROMA = "00000000-0000-4000-8000-000000000001";
let db: PGlite, empty: Blob, sent: { to: string[]; subject: string; text: string }[], ids: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  browser.jar.clear();
  browser.host = "business.localhost:3000";
  waiting.length = 0;
  sent = [];
  vi.stubEnv("RESEND_API_KEY", "re_only_for_this_test");
  vi.stubEnv("EMAIL_TEST_INBOX", INBOX);
  db = await PGlite.create({ loadDataDir: empty });
  const store = globalThis as Record<string, unknown>;
  store.klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  delete store.klopaAuth;
  vi.stubGlobal("fetch", async (_url: string, o: RequestInit) => { sent.push(JSON.parse(String(o.body))); return Response.json({ id: "1" }); });
  ids = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username, r.id]));
}, 30_000);
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const code = () => sent.at(-1)!.subject.match(/^\d{6}/)![0], wrong = (right: string) => (right === "000000" ? "000001" : "000000");
const no = (text: ConstructorParameters<typeof Refused>[0]) => new Refused(text);
const count = async (table: string, where = "true") => (await db.query<{ n: number }>(`select count(*)::int as n from ${table} where ${where}`)).rows[0].n;
const form = (x: Record<string, string>) => { const data = new FormData(); for (const [k, v] of Object.entries(x)) data.set(k, v); return data; };

describe("owners and staff", () => {
  /** Confirms an email the way a person does it. */
  const confirm = async (who: string, email = "test.inbox+roma@example.com") => {
    await p.askPasswordEmail(ids[who], { email, own: LOCAL_PASSWORD });
    await p.confirmPasswordEmail(ids[who], ROMA, { code: code() });
  };
  const forgot = async (username: string) => { await p.askStaffCode(forgotName.parse({ username })); await answered(); };
  const reset = (username: string, c: string, password = NEW) => p.resetStaffPassword(resetByName.parse({ username, code: c, password }));

  test("the email counts only after the own password and the right code", async () => {
    const me = ids["roma.vlasnik"];
    await expect(p.askPasswordEmail(me, { email: INBOX, own: "wrong-password" })).rejects.toEqual(no("error.password"));
    expect(sent).toEqual([]);
    await p.askPasswordEmail(me, { email: INBOX, own: LOCAL_PASSWORD });
    expect(sent[0]).toMatchObject({ to: [INBOX], subject: expect.stringContaining("je kod za potvrdu emaila") });
    await expect(p.confirmPasswordEmail(me, ROMA, { code: wrong(code()) })).rejects.toEqual(no("error.code"));
    expect(await p.myPasswordEmail(me)).toBeNull();
    await expect(p.confirmPasswordEmail(ids["roma.konobar"], ROMA, { code: code() })).rejects.toEqual(no("error.code")); // the code of somebody else
    await p.confirmPasswordEmail(me, ROMA, { code: code() });
    expect(await p.myPasswordEmail(me)).toBe(INBOX);
  });
  test("an address that gets no email on the test site is refused with a clear answer", async () => {
    await expect(p.askPasswordEmail(ids["roma.vlasnik"], { email: "selma@example.com", own: LOCAL_PASSWORD })).rejects.toEqual(no("password.notSent"));
  });
  test("a new password with the code: the old one ends, every device is signed out, and it is in the activity", async () => {
    await confirm("roma.konobar");
    expect(await signIn("business", "roma.konobar", LOCAL_PASSWORD)).toMatchObject({ ok: true });
    await forgot(" Roma.Konobar ");
    expect(sent.at(-1)).toMatchObject({ to: [INBOX], text: expect.stringContaining("roma.konobar") });
    await reset("roma.konobar", code());
    expect(await count("sessions")).toBe(0);
    expect(await signIn("business", "roma.konobar", LOCAL_PASSWORD)).toEqual({ error: "error.signIn" });
    expect(await signIn("business", "roma.konobar", NEW)).toMatchObject({ ok: true });
    expect(await count("audit_log", "action in ('own_email', 'own_password_code')")).toBe(2);
    expect(JSON.stringify((await db.query("select details from audit_log")).rows)).not.toContain("@");
  });
  test("a code works once, only the last one, and not after 5 wrong tries or 10 minutes", async () => {
    await confirm("roma.konobar");
    await forgot("roma.konobar");
    const first = code();
    await forgot("roma.konobar");
    if (first !== code()) await expect(reset("roma.konobar", first)).rejects.toEqual(no("error.code"));
    await reset("roma.konobar", code());
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));

    await forgot("roma.konobar");
    for (let i = 0; i < 5; i++) await expect(reset("roma.konobar", wrong(code()))).rejects.toEqual(no("error.code"));
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));

    await forgot("roma.konobar");
    await db.exec("update email_codes set until = now() - interval '1 second'");
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));
  });
  test("a code for confirming an email cannot change a password", async () => {
    await confirm("roma.konobar");
    await p.askPasswordEmail(ids["roma.konobar"], { email: INBOX, own: LOCAL_PASSWORD });
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));
  });
  test("the same answer for an unknown name, no email, a turned off account and Admin, and nothing is sent", async () => {
    await confirm("roma.kuhinja");
    await db.query("update users set disabled = true where username = 'roma.kuhinja'");
    await db.query("insert into password_emails (user_id, email) values ($1, $2)", [ids["klopa.admin"], INBOX]);
    sent = [];
    for (const name of ["nema.me", "roma.vozac", "roma.menadzer", "roma.kuhinja", "klopa.admin", ""]) {
      await expect(forgot(name)).resolves.toBeUndefined();
      await expect(reset(name, "123456")).rejects.toEqual(no("error.code"));
    }
    expect(sent).toEqual([]);
  });
  test("two accounts can share one address, and each gets its own code", async () => {
    await confirm("roma.vlasnik", INBOX);
    await confirm("roma.konobar", INBOX);
    await forgot("roma.konobar");
    await expect(reset("roma.vlasnik", code())).rejects.toEqual(no("error.code"));
    await reset("roma.konobar", code());
    expect(await signIn("business", "roma.vlasnik", LOCAL_PASSWORD)).toMatchObject({ ok: true });
  });
  test("a new password from the owner, or removing the email, closes this way at once", async () => {
    await confirm("roma.konobar");
    await forgot("roma.konobar");
    await setPassword(ids["roma.vlasnik"], { user: ids["roma.konobar"], password: "od-vlasnika-2027" });
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));
    expect(await count("password_emails")).toBe(0);
    await confirm("roma.vlasnik");
    await forgot("roma.vlasnik");
    await p.removePasswordEmail(ids["roma.vlasnik"], ROMA);
    await expect(reset("roma.vlasnik", code())).rejects.toEqual(no("error.code"));
  });
  test("an account that was turned off after the code stays closed", async () => {
    await confirm("roma.konobar");
    await forgot("roma.konobar");
    await switchAccount(ids["roma.vlasnik"], { user: ids["roma.konobar"], disabled: true });
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.code"));
  });
  test("not even the owner or Admin can read the addresses and codes", async () => {
    await confirm("roma.konobar");
    for (const who of ["roma.vlasnik", "klopa.admin"]) for (const table of ["password_emails", "email_codes"] as const)
      await expect(asMember(ids[who], (tx) => tx.selectFrom(table).select("email").execute())).rejects.toThrow(/permission denied/);
  });
  test("nobody can send emails or try codes without end", async () => {
    await confirm("roma.konobar");
    sent = [];
    for (let i = 0; i < 4; i++) await forgot("roma.konobar");
    await expect(forgot("roma.konobar")).rejects.toEqual(no("error.tooMany"));
    expect(sent).toHaveLength(4);
    for (let i = 0; i < 12; i++) await expect(reset("roma.konobar", wrong(code()))).rejects.toEqual(no("error.code"));
    await expect(reset("roma.konobar", code())).rejects.toEqual(no("error.tooMany"));
  });
  test("only in the Business portal, and a short password is refused", async () => {
    const data = { username: "roma.konobar", code: "123456", password: NEW };
    for (const host of ["admin.localhost:3000", "localhost:3000"]) {
      browser.host = host;
      expect(await actions.forgotPasswordAction({}, form(data))).toEqual({ error: "error.notAllowed" });
      expect(await actions.resetPasswordAction({}, form(data))).toEqual({ error: "error.notAllowed" });
    }
    browser.host = "business.localhost:3000";
    expect(await actions.resetPasswordAction({}, form({ ...data, password: "short" }))).toEqual({ error: "error.newPassword" });
    expect(await actions.askPasswordEmailAction({}, form({ email: INBOX, own: LOCAL_PASSWORD }))).toEqual({ go: "/" }); // not signed in
  });
});

describe("customers", () => {
  beforeEach(() => { browser.host = "localhost:3000"; });
  const me = async () => (await auth().api.getSession({ headers: new Headers({ cookie: [...browser.jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") }) }))?.user.email ?? null;
  let phones = 100;
  /** A new customer with the code from the screen. */
  const join = async (email: string, password?: string) => {
    browser.jar.clear();
    const { id } = await signInWithCode({ email, code: (await askForCode(email))! });
    await saveFirstDetails(id, { name: "Ana Test", phone: `061 555 ${++phones}`, offers: false });
    if (password) await p.saveMyPassword({ id, email }, { current: "", password });
    return id;
  };

  test("without a password everything stays as it was", async () => {
    await join("ana@example.com");
    expect(await askForCode("ana@example.com")).toMatch(/^\d{6}$/);
    await expect(p.signInWithPassword({ email: "ana@example.com", password: "" })).rejects.toEqual(no("error.password"));
    await expect(p.askCustomerCode("ana@example.com")).rejects.toEqual(no("password.notSent"));
  });
  test("with a password the code on the screen no longer opens the account, and other devices are signed out", async () => {
    const id = await join(INBOX), early = (await askForCode(INBOX))!;
    await signInWithCode({ email: INBOX, code: early });
    expect(await count("sessions")).toBe(2);
    const late = (await askForCode(INBOX))!;
    await p.saveMyPassword({ id, email: INBOX }, { current: "", password: LOCAL_PASSWORD });
    expect(await count("sessions")).toBe(1);
    expect(await me()).toBe(INBOX);
    await expect(askForCode(INBOX)).rejects.toEqual(no("login.usePassword"));
    await expect(signInWithCode({ email: INBOX, code: late })).rejects.toEqual(no("login.usePassword"));
    expect(await actions.askCodeAction({}, form({ email: INBOX }))).toEqual({ password: true });
    browser.jar.clear();
    await expect(p.signInWithPassword({ email: INBOX, password: NEW })).rejects.toEqual(no("error.password"));
    expect(await p.signInWithPassword({ email: INBOX, password: LOCAL_PASSWORD })).toEqual({ id, name: "Ana Test", ready: true });
    expect(await me()).toBe(INBOX);
  });
  test("changing it needs the old one", async () => {
    const id = await join(INBOX, LOCAL_PASSWORD);
    for (const current of ["", "wrong-password"]) await expect(p.saveMyPassword({ id, email: INBOX }, { current, password: NEW })).rejects.toEqual(no("error.password"));
    await p.saveMyPassword({ id, email: INBOX }, { current: LOCAL_PASSWORD, password: NEW });
    expect(await me()).toBe(INBOX);
    expect(await p.signInWithPassword({ email: INBOX, password: NEW })).toMatchObject({ id });
  });
  test("forgotten: the code from the email gives a new password and signs in", async () => {
    const id = await join(INBOX, LOCAL_PASSWORD);
    browser.jar.clear();
    await p.askCustomerCode(INBOX);
    expect(sent.at(-1)).toMatchObject({ to: [INBOX], subject: expect.stringContaining("je kod za novu lozinku") });
    await expect(p.resetCustomerPassword({ email: INBOX, code: wrong(code()), password: NEW })).rejects.toEqual(no("error.code"));
    expect(await p.resetCustomerPassword(resetByEmail.parse({ email: INBOX, code: ` ${code()} `, password: NEW }))).toMatchObject({ id, ready: true });
    expect([await me(), await count("sessions")]).toEqual([INBOX, 1]);
    await expect(p.signInWithPassword({ email: INBOX, password: LOCAL_PASSWORD })).rejects.toEqual(no("error.password"));
    await expect(p.resetCustomerPassword({ email: INBOX, code: code(), password: NEW })).rejects.toEqual(no("error.code"));
  });
  test("the code is never shown, and an invented address reads why nothing came", async () => {
    await join("ana@example.com", LOCAL_PASSWORD);
    expect(await actions.forgotMyPasswordAction({}, form({ email: "ana@example.com" }))).toEqual({ error: "password.notSent", n: "" });
    expect(sent).toEqual([]);
  });
  test("accounts of staff are not opened this way", async () => {
    await db.query("update users set email = $1 where username = 'roma.konobar'", [INBOX]);
    for (const work of [() => p.signInWithPassword({ email: INBOX, password: LOCAL_PASSWORD }), () => p.askCustomerCode(INBOX), () => p.resetCustomerPassword({ email: INBOX, code: "123456", password: NEW })]) await expect(work()).rejects.toEqual(no("login.staff"));
  });
  test("the first Google sign-in ends the password, because somebody else may have chosen it", async () => {
    const id = await join(INBOX, LOCAL_PASSWORD);
    await (await auth().$context).internalAdapter.createAccount({ userId: id, providerId: "google", accountId: "1001" });
    expect([await count("credentials", `user_id = '${id}'`), await count("sessions")]).toEqual([1, 0]);
    for (const work of [() => p.signInWithPassword({ email: INBOX, password: LOCAL_PASSWORD }), () => p.askCustomerCode(INBOX), () => p.saveMyPassword({ id, email: INBOX }, { current: "", password: NEW })]) await expect(work()).rejects.toEqual(no("login.useGoogle"));
  });
  test("a password can be chosen already with the name and phone, but nobody must", async () => {
    const typed = { name: "Ana Test", phone: "061 555 001" };
    for (const password of [undefined, ""]) expect(firstDetails.safeParse({ ...typed, password }).success).toBe(true);
    await signInWithCode({ email: INBOX, code: (await askForCode(INBOX))! });
    expect(await actions.firstDetailsAction({}, form({ ...typed, password: "short" }))).toEqual({ error: "error.newPassword" });
    expect(await count("customers")).toBe(0);
    expect(await actions.firstDetailsAction({}, form({ ...typed, password: NEW }))).toEqual({ done: true });
    expect(await p.signInWithPassword({ email: INBOX, password: NEW })).toMatchObject({ ready: true });
  });
});
