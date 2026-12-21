import { createOTP } from "@better-auth/utils/otp";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { migrate, seed } from "../scripts/local-db";
import { LOCAL_PASSWORD, seedAccounts } from "../scripts/seed-accounts";

/* The real server code with a real database in memory. Only the browser around it is imitated. */
const browser = vi.hoisted(() => ({ address: "1.1.1.1", cookies: new Map<string, string>() }));
vi.mock("server-only", () => ({}));
const imitated = vi.hoisted(() => () => ({
  headers: async () => new Headers({ "x-real-ip": browser.address, cookie: [...browser.cookies].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") }),
  cookies: async () => ({ set: (name: string, value: string) => void (value ? browser.cookies.set(name, value) : browser.cookies.delete(name)) }),
}));
vi.mock("next/headers", imitated);
vi.mock("next/headers.js", imitated); // the name that Better Auth uses


const { changeAccess, createAccount, listAccounts, NotAllowed, readLog, setPassword, switchAccount } = await import("@/server/accounts");
const { confirmCode, signIn, startProtection } = await import("@/server/sign-in");
const { auth } = await import("@/server/auth");

const [PIZZERIA, PANONIKA, SONI_HAN] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000010${n}`);
let db: PGlite;
let ids: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  ids = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username, r.id]));
}, 60_000);

let next = 0;
/** Signs in from a new browser, so the limits of the other tests do not count. */
const enter = (username: string, password = LOCAL_PASSWORD, portal: "business" | "admin" = "business") => {
  browser.address = `10.0.0.${++next}`;
  browser.cookies.clear();
  return signIn(portal, username, password);
};
const signedIn = async () => {
  const { headers } = await import("next/headers");
  return (await auth().api.getSession({ headers: await headers() }))?.user.username ?? null;
};
const OK = { ok: true, needsCode: false }, WRONG = { error: "error.signIn" };

describe("sign-in", () => {
  test("right password", async () => {
    expect(await enter("roma.konobar")).toEqual(OK);
    expect(await signedIn()).toBe("roma.konobar");
  });
  test("the same answer for a wrong password, an unknown name and the wrong portal", async () => {
    expect(await enter("roma.konobar", "wrong-password")).toEqual(WRONG);
    expect(await enter("no.such.person")).toEqual(WRONG);
    expect(await enter("klopa.admin")).toEqual(WRONG);
    expect(await enter("roma.vlasnik", LOCAL_PASSWORD, "admin")).toEqual(WRONG);
    expect(await signedIn()).toBeNull();
  });
  test("after 8 wrong tries also the right password must wait", async () => {
    await enter("nane.tablet", "wrong-password");
    for (let i = 0; i < 7; i++) expect(await signIn("business", "nane.tablet", "wrong-password")).toEqual(WRONG);
    expect(await signIn("business", "nane.tablet", LOCAL_PASSWORD)).toEqual({ error: "error.tooMany" });
    expect(await enter("nane.tablet")).toEqual(OK); // another device still can
  });
});

describe("second check of Admin", () => {
  test("turning it on keeps Admin signed in, and later the password alone is not enough", async () => {
    expect(await enter("klopa.admin", LOCAL_PASSWORD, "admin")).toEqual(OK);
    const start = await startProtection({ id: ids["klopa.admin"] }, LOCAL_PASSWORD);
    if (!start.uri || !start.backupCodes) throw new Error("not started");
    const secret = new URL(start.uri).searchParams.get("secret")!;
    const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
    const app = createOTP(bits.match(/.{8}/g)!.map((b) => String.fromCharCode(parseInt(b, 2))).join(""));
    expect(await confirmCode(await app.totp())).toEqual(OK);
    expect(await signedIn()).toBe("klopa.admin");

    expect(await enter("klopa.admin", LOCAL_PASSWORD, "admin")).toEqual({ ok: true, needsCode: true });
    expect(await signedIn()).toBeNull();
    expect(await confirmCode("not-a-code")).toEqual({ error: "error.code" });
    expect(await signedIn()).toBeNull();
    expect(await confirmCode(await app.totp())).toEqual(OK);
    expect(await signedIn()).toBe("klopa.admin");

    await enter("klopa.admin", LOCAL_PASSWORD, "admin");
    expect(await confirmCode(start.backupCodes[0])).toEqual(OK);
    await enter("klopa.admin", LOCAL_PASSWORD, "admin");
    expect(await confirmCode(start.backupCodes[0])).toEqual({ error: "error.code" }); // works only once
  });
});

describe("accounts made by the owner", () => {
  const PASSWORD = "another-test-1";
  test("new account: signs in and sees the right shop", async () => {
    await createAccount(ids["roma.vlasnik"], { name: "Tablet", username: "roma.novi", password: PASSWORD, role: "waiter", branches: [PIZZERIA] });
    expect(await enter("roma.novi", PASSWORD)).toEqual(OK);
    expect((await listAccounts(ids["roma.vlasnik"])).find((a) => a.username === "roma.novi")).toMatchObject({ role: "waiter", branches: [{ id: PIZZERIA }] });
  });
  test("nothing is left over when the shop is not mine", async () => {
    await expect(createAccount(ids["roma.vlasnik"], { name: "X", username: "roma.lose", password: PASSWORD, role: "waiter", branches: [PIZZERIA, SONI_HAN] })).rejects.toThrow(NotAllowed);
    await expect(createAccount(ids["roma.menadzer"], { name: "X", username: "roma.lose", password: PASSWORD, role: "waiter", branches: [PIZZERIA] })).rejects.toThrow(/row-level security/);
    expect((await db.query("select 1 from users where username = 'roma.lose'")).rows).toEqual([]);
  });
  test("role and shops change", async () => {
    await changeAccess(ids["roma.vlasnik"], { user: ids["roma.konobar"], role: "manager", branches: [PIZZERIA, PANONIKA] });
    expect((await listAccounts(ids["roma.vlasnik"])).find((a) => a.username === "roma.konobar")).toMatchObject({ role: "manager", branches: [{ id: PANONIKA }, { id: PIZZERIA }] });
  });
  test("a new password signs out all devices", async () => {
    await enter("roma.kuhinja");
    await setPassword(ids["roma.vlasnik"], { user: ids["roma.kuhinja"], password: PASSWORD });
    expect(await signedIn()).toBeNull();
    expect(await enter("roma.kuhinja")).toEqual(WRONG);
    expect(await enter("roma.kuhinja", PASSWORD)).toEqual(OK);
  });
  test("an account that is turned off is signed out and cannot come back until it is turned on", async () => {
    await enter("panonika.tablet");
    await switchAccount(ids["roma.vlasnik"], { user: ids["panonika.tablet"], disabled: true });
    expect(await signedIn()).toBeNull();
    expect(await enter("panonika.tablet")).toEqual(WRONG);
    await switchAccount(ids["roma.vlasnik"], { user: ids["panonika.tablet"], disabled: false });
    expect(await enter("panonika.tablet")).toEqual(OK);
  });
  test.each(["sonihan.vozac", "sonihan.vlasnik", "klopa.admin", "roma.vlasnik"])("refused: password or switch of %s", async (who) => {
    await expect(setPassword(ids["roma.vlasnik"], { user: ids[who], password: PASSWORD })).rejects.toThrow(NotAllowed);
    await expect(switchAccount(ids["roma.vlasnik"], { user: ids[who], disabled: true })).rejects.toThrow(NotAllowed);
    await expect(changeAccess(ids["roma.vlasnik"], { user: ids[who], role: "waiter", branches: [PIZZERIA] })).rejects.toThrow(NotAllowed);
  });
  test("the activity log has it, without passwords", async () => {
    const lines = await readLog(ids["roma.vlasnik"]);
    expect(lines.map((l) => l.action)).toEqual(expect.arrayContaining(["sign_in", "account_created", "account_access", "account_password", "account_off", "account_on"]));
    expect(JSON.stringify(lines)).not.toContain(PASSWORD);
  });
});
