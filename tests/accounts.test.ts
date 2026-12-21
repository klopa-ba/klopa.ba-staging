import { createOTP } from "@better-auth/utils/otp";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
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


const { changeAccess, createAccount, createAdmin, listAccounts, listAllAccounts, NotAllowed, readLog, Refused, setAdminPassword, setPassword, switchAccount, switchAdmin } = await import("@/server/accounts");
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

describe("Admin and all accounts", () => {
  const PASSWORD = "from-the-admin-1", OWN = LOCAL_PASSWORD;
  const admin = () => ids["klopa.admin"];
  const idOf = async (username: string) => (await db.query<{ id: string }>("select id from users where username = $1", [username])).rows[0].id;
  beforeEach(async () => { await db.exec("delete from rate_limits"); });

  test("sees owners, staff and Admins with their shops, and nobody else may", async () => {
    const list = await listAllAccounts(admin()), one = (u: string) => list.find((a) => a.username === u);
    expect(one("roma.vlasnik")).toMatchObject({ role: "owner", shops: ["Kafe Panonika", "Pizzeria Roma"] });
    expect(one("sonihan.vozac")).toMatchObject({ role: "driver" });
    expect(one("klopa.admin")).toMatchObject({ role: "admin", shops: [] });
    expect(JSON.stringify(list)).not.toMatch(/password|hash/i);
    for (const who of ["roma.vlasnik", "roma.menadzer", "roma.konobar"]) await expect(listAllAccounts(ids[who])).rejects.toThrow(NotAllowed);
  });
  test.each(["nane.vlasnik", "sonihan.vozac"])("sets a new password for %s, and the shop can read it in the activity", async (who) => {
    await enter(who);
    await setPassword(admin(), { user: ids[who], password: PASSWORD });
    expect(await signedIn()).toBeNull();
    expect(await enter(who)).toEqual(WRONG);
    expect(await enter(who, PASSWORD)).toEqual(OK);
    expect((await readLog(ids[who === "nane.vlasnik" ? who : "sonihan.vlasnik"])).map((l) => l.action)).toContain("account_password");
  });
  test("turns an owner off and on", async () => {
    await switchAccount(admin(), { user: ids["park.vlasnik"], disabled: true });
    expect(await enter("park.vlasnik")).toEqual(WRONG);
    await switchAccount(admin(), { user: ids["park.vlasnik"], disabled: false });
    expect(await enter("park.vlasnik")).toEqual(OK);
  });
  test("adds one more Admin, who signs in only at the Admin portal", async () => {
    await createAdmin(admin(), { name: "Druga Test", username: "druga.admin", password: PASSWORD, own: OWN });
    expect(await enter("druga.admin", PASSWORD, "admin")).toEqual(OK);
    expect(await enter("druga.admin", PASSWORD)).toEqual(WRONG);
    expect((await listAllAccounts(await idOf("druga.admin"))).find((a) => a.username === "druga.admin")).toMatchObject({ role: "admin", app: false });
  });
  test("needs the own password, and only Admin can do it", async () => {
    const wanted = { name: "X", username: "lose.admin", password: PASSWORD };
    await expect(createAdmin(admin(), { ...wanted, own: "wrong-password" })).rejects.toEqual(new Refused("error.password"));
    for (const who of ["roma.vlasnik", "roma.konobar"]) {
      await expect(createAdmin(ids[who], { ...wanted, own: OWN })).rejects.toThrow(NotAllowed);
      await expect(setAdminPassword(ids[who], { user: admin(), password: PASSWORD, own: OWN })).rejects.toThrow(NotAllowed);
      await expect(switchAdmin(ids[who], { user: admin(), disabled: true, own: OWN })).rejects.toThrow(NotAllowed);
    }
    expect((await db.query("select 1 from users where username = 'lose.admin'")).rows).toEqual([]);
    expect((await db.query("select 1 from platform_admins")).rows).toHaveLength(2);
  });
  test("after 8 wrong own passwords also the right one must wait", async () => {
    const second = await idOf("druga.admin");
    for (let i = 0; i < 8; i++) await expect(switchAdmin(admin(), { user: second, disabled: true, own: "wrong-password" })).rejects.toEqual(new Refused("error.password"));
    await expect(switchAdmin(admin(), { user: second, disabled: true, own: OWN })).rejects.toEqual(new Refused("error.tooMany"));
  });
  test("a new password for another Admin disconnects the app and signs out", async () => {
    const second = await idOf("druga.admin");
    await db.query("update users set two_factor_enabled = true where id = $1", [second]);
    await db.query("insert into two_factors (id, user_id, secret, backup_codes) values (gen_random_uuid(), $1, 'x', 'x')", [second]);
    await setAdminPassword(admin(), { user: second, password: "second-password-2", own: OWN });
    expect((await db.query("select 1 from two_factors where user_id = $1", [second])).rows).toEqual([]);
    expect(await enter("druga.admin", PASSWORD, "admin")).toEqual(WRONG);
    expect(await enter("druga.admin", "second-password-2", "admin")).toEqual(OK);
  });
  test("one Admin always stays: not myself, and not by an Admin who is turned off", async () => {
    const second = await idOf("druga.admin");
    await expect(switchAdmin(admin(), { user: admin(), disabled: true, own: OWN })).rejects.toThrow(NotAllowed);
    await expect(setAdminPassword(admin(), { user: ids["roma.vlasnik"], password: PASSWORD, own: OWN })).rejects.toThrow(NotAllowed);
    await expect(setPassword(admin(), { user: second, password: PASSWORD })).rejects.toThrow(NotAllowed); // the way for shop accounts does not reach Admins
    await enter("druga.admin", "second-password-2", "admin");
    await switchAdmin(admin(), { user: second, disabled: true, own: OWN });
    expect(await signedIn()).toBeNull();
    await expect(switchAdmin(second, { user: admin(), disabled: true, own: "second-password-2" })).rejects.toThrow(NotAllowed);
    await expect(listAllAccounts(second)).rejects.toThrow(NotAllowed);
    const lines = await readLog(admin());
    expect(lines.map((l) => l.action)).toEqual(expect.arrayContaining(["admin_created", "admin_password", "admin_off"]));
    expect(JSON.stringify(lines)).not.toMatch(/from-the-admin-1|second-password-2/);
  });
});
