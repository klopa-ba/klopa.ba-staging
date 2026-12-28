import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import type { Transaction } from "kysely";
import type { z } from "zod";
import type { adminPassword, changedAccess, newAccount, newAdmin, newPassword, Role, StaffRole, switchedAccount, switchedAdmin } from "@/core/accounts";
import { asMember, asSystem } from "@/db";
import type { Database } from "@/db/types";
import type { TextKey } from "@/i18n/texts";
import { allowed } from "./limits";

/* Every function works with the rights of the person `me`. PostgreSQL refuses accounts and shops of other businesses. */

export class NotAllowed extends Error {}
/** The work is not possible now, and the person should read why. */
export class Refused extends Error {
  constructor(readonly text: TextKey, /** What to put into "{n}" of the text. */ readonly n = "") { super(text); }
}
type Tx = Transaction<Database>;

export const writeLog = (tx: Tx, me: string, business: string | null, action: string, details: Record<string, string> = {}, branch: string | null = null) =>
  tx.insertInto("audit_log").values({ user_id: me, business_id: business, branch_id: branch, action, details: JSON.stringify(details) }).execute();

/** Needs all rights, so call it inside asSystem. */
export async function insertUser(tx: Tx, u: { id: string; name: string; username: string; hash: string }) {
  await tx.insertInto("users").values({ id: u.id, name: u.name, email: `${u.username}@accounts.invalid`, username: u.username, display_username: u.username }).execute();
  await tx.insertInto("credentials").values({ id: randomUUID(), account_id: u.id, provider_id: "credential", user_id: u.id, password: u.hash }).execute();
}

/** Accounts of the businesses that I own, with their roles and shops. */
export const listAccounts = (me: string) =>
  asMember(me, async (db) => {
    const users = await db.selectFrom("users").select(["id", "name", "username", "disabled"]).orderBy("disabled").orderBy("name").execute();
    const roles = await db.selectFrom("memberships as m").leftJoin("branches as b", "b.id", "m.branch_id")
      .select(["m.user_id", "m.role", "m.branch_id", "b.name as branch"]).orderBy("b.name").execute();
    return users.map((u) => {
      const own = roles.filter((r) => r.user_id === u.id);
      return { ...u, role: (own[0]?.role ?? "waiter") as Role, branches: own.flatMap((r) => (r.branch_id ? [{ id: r.branch_id, name: r.branch ?? "" }] : [])) };
    });
  });

/** Gives one role in the chosen shops. Fails when one of them is not mine. */
async function giveAccess(tx: Tx, user: string, role: StaffRole, branches: string[]) {
  const wanted = [...new Set(branches)];
  const mine = await tx.selectFrom("branches").select(["id", "business_id"]).where("id", "in", wanted).execute();
  if (mine.length !== wanted.length) throw new NotAllowed();
  await tx.insertInto("memberships").values(mine.map((b) => ({ user_id: user, business_id: b.business_id, branch_id: b.id, role }))).execute();
  return mine[0].business_id;
}

/** Changes something on a staff account, and fails when I do not manage it. Returns its username. */
async function touch(tx: Tx, user: string, change: { disabled?: boolean } = {}) {
  const done = await tx.updateTable("users").set({ ...change, updated_at: new Date() }).where("id", "=", user).executeTakeFirst();
  if (done.numUpdatedRows !== 1n) throw new NotAllowed();
  const row = await tx.selectFrom("users as u").innerJoin("memberships as m", "m.user_id", "u.id")
    .select(["u.username", "m.business_id"]).where("u.id", "=", user).executeTakeFirstOrThrow();
  return { username: row.username ?? "", business: row.business_id };
}

export const signOutEverywhere = (tx: Tx, user: string) => tx.deleteFrom("sessions").where("user_id", "=", user).execute();
/** Also ends waiting codes. Needs all rights. */
export async function forgetPasswordEmail(tx: Tx, user: string) {
  await tx.deleteFrom("password_emails").where("user_id", "=", user).execute();
  await tx.deleteFrom("email_codes").where("user_id", "=", user).execute();
}

export async function createAccount(me: string, a: z.output<typeof newAccount>) {
  const id = randomUUID(), hash = await hashPassword(a.password);
  await asMember(me, async (tx) => {
    await asSystem(tx, () => insertUser(tx, { id, name: a.name, username: a.username, hash }));
    const business = await giveAccess(tx, id, a.role, a.branches);
    await writeLog(tx, me, business, "account_created", { username: a.username, role: a.role });
  });
}

export const changeAccess = (me: string, a: z.output<typeof changedAccess>) =>
  asMember(me, async (tx) => {
    const { username } = await touch(tx, a.user);
    await tx.deleteFrom("memberships").where("user_id", "=", a.user).execute();
    const business = await giveAccess(tx, a.user, a.role, a.branches);
    await writeLog(tx, me, business, "account_access", { username, role: a.role });
  });

/** Also forgets the email for a forgotten password: the account may now belong to another person, and the one before must not get in. */
export async function setPassword(me: string, a: z.output<typeof newPassword>) {
  const hash = await hashPassword(a.password);
  await asMember(me, async (tx) => {
    const { username, business } = await touch(tx, a.user);
    await asSystem(tx, async () => {
      await tx.updateTable("credentials").set({ password: hash, updated_at: new Date() }).where("user_id", "=", a.user).where("provider_id", "=", "credential").execute();
      await signOutEverywhere(tx, a.user);
      await forgetPasswordEmail(tx, a.user);
    });
    await writeLog(tx, me, business, "account_password", { username });
  });
}

export const switchAccount = (me: string, a: z.output<typeof switchedAccount>) =>
  asMember(me, async (tx) => {
    const { username, business } = await touch(tx, a.user, { disabled: a.disabled });
    if (a.disabled) await asSystem(tx, () => signOutEverywhere(tx, a.user));
    await writeLog(tx, me, business, a.disabled ? "account_off" : "account_on", { username });
  });

/* ---------- Only Admin ---------- */

async function mustBeAdmin(tx: Tx, me: string) {
  if (!(await tx.selectFrom("platform_admins").select("user_id").where("user_id", "=", me).executeTakeFirst())) throw new NotAllowed();
}

/** Owners and staff of all shops, and the Admins. Never a password: only a new one can be set. */
export const listAllAccounts = (me: string) =>
  asMember(me, async (tx) => {
    await mustBeAdmin(tx, me);
    const users = await tx.selectFrom("users").select(["id", "name", "username", "disabled"]).orderBy("name").execute();
    const roles = await tx.selectFrom("memberships as m").innerJoin("branches as b", (j) => j.onRef("b.business_id", "=", "m.business_id").on((e) => e.or([e("m.branch_id", "is", null), e("m.branch_id", "=", e.ref("b.id"))])))
      .select(["m.user_id", "m.role", "b.name as shop"]).orderBy("b.name").execute();
    const admins = await asSystem(tx, () => tx.selectFrom("platform_admins as a").innerJoin("users as u", "u.id", "a.user_id").select(["u.id", "u.two_factor_enabled"]).execute());
    return users.flatMap((u) => {
      const own = roles.filter((r) => r.user_id === u.id), admin = admins.find((a) => a.id === u.id), role = admin ? "admin" as const : own[0]?.role as Role | undefined;
      return role ? [{ ...u, username: u.username ?? "", role, shops: [...new Set(own.map((r) => r.shop))], app: Boolean(admin?.two_factor_enabled) }] : [];
    });
  });

/**
 * Work on Admin accounts. It needs the own password again, because an Admin reaches every shop.
 * All such work waits for each other, so two Admins cannot turn each other off at the same moment.
 */
async function onAdmins(me: string, own: string, work: (tx: Tx) => Promise<void>) {
  if (!(await allowed(`password:${me}`, 8))) throw new Refused("error.tooMany");
  await asMember(me, async (tx) => {
    const mine = await asSystem(tx, async () => {
      await tx.selectFrom("platform_admins").select("user_id").orderBy("user_id").forUpdate().execute();
      return tx.selectFrom("credentials").select("password").where("user_id", "=", me).where("provider_id", "=", "credential").executeTakeFirst();
    });
    await mustBeAdmin(tx, me);
    if (!mine?.password || !(await verifyPassword({ hash: mine.password, password: own }))) throw new Refused("error.password");
    await work(tx);
  });
}

/** Another Admin, not me. My own password has its own page, and nobody can turn off the last Admin. Needs all rights. */
async function otherAdmin(tx: Tx, me: string, user: string) {
  const row = await tx.selectFrom("platform_admins as a").innerJoin("users as u", "u.id", "a.user_id").select("u.username").where("a.user_id", "=", user).executeTakeFirst();
  if (!row || user === me) throw new NotAllowed();
  return row.username ?? "";
}

export async function createAdmin(me: string, a: z.output<typeof newAdmin>) {
  const id = randomUUID(), hash = await hashPassword(a.password);
  await onAdmins(me, a.own, async (tx) => {
    await asSystem(tx, async () => {
      await insertUser(tx, { id, name: a.name, username: a.username, hash });
      await tx.insertInto("platform_admins").values({ user_id: id }).execute();
    });
    await writeLog(tx, me, null, "admin_created", { username: a.username });
  });
}

/** Also disconnects the app for codes, because a lost phone is the usual reason. The next sign-in connects it again. */
export async function setAdminPassword(me: string, a: z.output<typeof adminPassword>) {
  const hash = await hashPassword(a.password);
  await onAdmins(me, a.own, async (tx) => {
    const username = await asSystem(tx, async () => {
      const name = await otherAdmin(tx, me, a.user);
      await tx.updateTable("credentials").set({ password: hash, updated_at: new Date() }).where("user_id", "=", a.user).where("provider_id", "=", "credential").execute();
      await tx.updateTable("users").set({ two_factor_enabled: false, updated_at: new Date() }).where("id", "=", a.user).execute();
      await tx.deleteFrom("two_factors").where("user_id", "=", a.user).execute();
      await signOutEverywhere(tx, a.user);
      return name;
    });
    await writeLog(tx, me, null, "admin_password", { username });
  });
}

export const switchAdmin = (me: string, a: z.output<typeof switchedAdmin>) =>
  onAdmins(me, a.own, async (tx) => {
    const username = await asSystem(tx, async () => {
      const name = await otherAdmin(tx, me, a.user);
      await tx.updateTable("users").set({ disabled: a.disabled, updated_at: new Date() }).where("id", "=", a.user).execute();
      if (a.disabled) await signOutEverywhere(tx, a.user);
      return name;
    });
    await writeLog(tx, me, null, a.disabled ? "admin_off" : "admin_on", { username });
  });

/** The last 50 lines that I may see: an owner of the own businesses, Admin of all. */
export const readLog = (me: string) =>
  asMember(me, (db) =>
    db.selectFrom("audit_log as l").leftJoin("users as u", "u.id", "l.user_id").leftJoin("businesses as b", "b.id", "l.business_id")
      .select(["l.id", "l.at", "l.action", "l.details", "u.name as who", "b.name as business"]).orderBy("l.at", "desc").limit(50).execute());
