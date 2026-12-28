import "server-only";
import { randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { sql } from "kysely";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import type { z } from "zod";
import type { emailCode, forgotName, passwordEmail, resetByName } from "@/core/accounts";
import type { myPassword, resetByEmail, signInPassword } from "@/core/customer";
import { asMember, asSystem, systemDb } from "@/db";
import { fill, isLang, LANG_COOKIE, translator, type Lang } from "@/i18n/texts";
import { isStaff, usesGoogle } from "./account-kind";
import { forgetPasswordEmail, NotAllowed, Refused, signOutEverywhere, writeLog } from "./accounts";
import { auth } from "./auth";
import { allowed, visitorAddress } from "./limits";
import { sendMail } from "./mail";
import { isRefusal } from "./sign-in";

/* Forgotten password, always with a code that goes only by email and never to the screen.
   Owners and staff: the code goes to an email that they confirmed before on the page "Moja lozinka". Admin has no such way in, because an Admin reaches every shop.
   Customers: the password is their choice. Whoever has one signs in with it, and the code on the screen no longer opens the account. */

type Use = "email" | "password";
const language = async (): Promise<Lang> => { const x = (await cookies()).get(LANG_COOKIE)?.value; return isLang(x) ? x : "bs"; };

/** Sends a new code. The one before stops working. False when no email went out. */
async function sendCode(user: string, use: Use, email: string, lang: Lang, username = ""): Promise<boolean> {
  const code = String(randomInt(1_000_000)).padStart(6, "0"), t = translator(lang), hash = await hashPassword(code), until = sql<Date>`now() + interval '10 minutes'`;
  await systemDb().insertInto("email_codes").values({ user_id: user, use, email, hash, until }).onConflict((c) => c.columns(["user_id", "use"]).doUpdateSet({ email, hash, until, tries: 0 })).execute();
  return sendMail({ use: "codes", to: email, subject: fill(t(use === "email" ? "mail.confirmSubject" : "mail.passwordSubject"), { n: code }), big: code,
    text: [fill(t(use === "email" ? "mail.confirmFor" : "mail.passwordFor"), { n: username || email }), t("mail.codeValid"), t("mail.codeIgnore")] });
}
/** The email that this code was sent to, or null. A right code works once. Without a user it takes equally long. */
async function takeCode(user: string | undefined, use: Use, typed: string): Promise<string | null> {
  const code = typed.replace(/\s/g, "");
  const row = user && await systemDb().updateTable("email_codes").set((e) => ({ tries: e("tries", "+", 1) })).where("user_id", "=", user).where("use", "=", use).where("until", ">", sql<Date>`now()`).where("tries", "<", 5).returning(["hash", "email"]).executeTakeFirst();
  if (!row) { await hashPassword(code); return null; }
  if (!(await verifyPassword({ hash: row.hash, password: code }))) return null;
  const used = await systemDb().deleteFrom("email_codes").where("user_id", "=", user).where("use", "=", use).where("hash", "=", row.hash).executeTakeFirst();
  return used.numDeletedRows ? row.email : null;
}
/** Saves the new password and signs out every device. */
async function replacePassword(user: string, password: string) {
  const hash = await hashPassword(password);
  await systemDb().transaction().execute(async (tx) => {
    const done = await tx.updateTable("credentials").set({ password: hash, updated_at: new Date() }).where("user_id", "=", user).where("provider_id", "=", "credential").executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await signOutEverywhere(tx, user);
  });
}
const tooMany = async (what: string, who: string, max = 8) => !(await allowed(`${what}:${await visitorAddress()}`, 30)) || !(await allowed(`${what}:${who}`, max));

// ---------- Owners and staff ----------
export const myPasswordEmail = async (me: string) => (await systemDb().selectFrom("password_emails").select("email").where("user_id", "=", me).executeTakeFirst())?.email ?? null;

/** Step 1: asks for the own password again, because a shared tablet may be open. */
export async function askPasswordEmail(me: string, d: z.output<typeof passwordEmail>) {
  if (!(await allowed(`password:${me}`, 8))) throw new Refused("error.tooMany");
  const mine = await systemDb().selectFrom("credentials").select("password").where("user_id", "=", me).where("provider_id", "=", "credential").executeTakeFirst();
  if (!mine?.password || !(await verifyPassword({ hash: mine.password, password: d.own }))) throw new Refused("error.password");
  if (!(await sendCode(me, "email", d.email, await language()))) throw new Refused("password.notSent");
}
/** Step 2: the code proves that the address belongs to this person. */
export async function confirmPasswordEmail(me: string, business: string, d: z.output<typeof emailCode>) {
  if (!(await allowed(`email-code:${me}`, 20))) throw new Refused("error.tooMany");
  const email = await takeCode(me, "email", d.code);
  if (!email) throw new Refused("error.code");
  await systemDb().insertInto("password_emails").values({ user_id: me, email }).onConflict((c) => c.column("user_id").doUpdateSet({ email, confirmed_at: new Date() })).execute();
  await asMember(me, (tx) => writeLog(tx, me, business, "own_email"));
}
export const removePasswordEmail = (me: string, business: string) =>
  asMember(me, async (tx) => {
    await asSystem(tx, () => forgetPasswordEmail(tx, me));
    await writeLog(tx, me, business, "own_email_off");
  });

/** An active account of a shop, never of Admin. */
const staffByName = (username: string) =>
  systemDb().selectFrom("users as u").innerJoin("password_emails as p", "p.user_id", "u.id").innerJoin("memberships as m", "m.user_id", "u.id").select(["u.id", "u.username", "p.email", "m.business_id"])
    .where("u.username", "=", username).where("u.disabled", "=", false).where((e) => e.not(e.exists(e.selectFrom("platform_admins as a").select("a.user_id").whereRef("a.user_id", "=", "u.id")))).executeTakeFirst();

/** Always the same answer, equally fast, so nobody finds out which usernames exist or have an email. The work happens after the page has answered. */
export async function askStaffCode(d: z.output<typeof forgotName>) {
  if (await tooMany("forgot", d.username, 4)) throw new Refused("error.tooMany");
  const lang = await language();
  after(async () => {
    const user = await staffByName(d.username);
    if (user) await sendCode(user.id, "password", user.email, lang, user.username ?? "");
  });
}
export async function resetStaffPassword(d: z.output<typeof resetByName>) {
  if (await tooMany("forgot-code", d.username, 12)) throw new Refused("error.tooMany");
  const user = await staffByName(d.username);
  // An email that was removed or changed in the meantime gives no way in.
  if ((await takeCode(user?.id, "password", d.code)) !== user?.email || !user) throw new Refused("error.code");
  await replacePassword(user.id, d.password);
  await asMember(user.id, (tx) => writeLog(tx, user.id, user.business_id, "own_password_code"));
}

// ---------- Customers ----------
/** The account with a password behind this address. Staff and accounts with Google are refused. */
async function withPassword(email: string) {
  if (await isStaff(email)) throw new Refused("login.staff");
  if (await usesGoogle(email)) throw new Refused("login.useGoogle");
  return systemDb().selectFrom("users as u").innerJoin("credentials as c", "c.user_id", "u.id").leftJoin("customers as k", "k.user_id", "u.id").select(["u.id", "u.name", "k.user_id as ready"]).where("u.email", "=", email).where("c.provider_id", "=", "credential").executeTakeFirst();
}
type Person = { id: string; name: string; ready: boolean };
async function enter(email: string, password: string): Promise<Person> {
  try {
    const { user } = await auth().api.signInEmail({ body: { email, password }, headers: await headers() });
    const known = await systemDb().selectFrom("customers").select("user_id").where("user_id", "=", user.id).executeTakeFirst();
    return { id: user.id, name: user.name, ready: Boolean(known) };
  } catch (error) {
    if (isRefusal(error)) throw new Refused("error.password");
    throw error;
  }
}
export async function signInWithPassword(d: z.output<typeof signInPassword>): Promise<Person> {
  if (await tooMany("mail-password", d.email)) throw new Refused("error.tooMany");
  if (!(await withPassword(d.email))) throw new Refused("error.password");
  return enter(d.email, d.password);
}
export async function askCustomerCode(email: string) {
  if (await tooMany("mail-forgot", email, 4)) throw new Refused("error.tooMany");
  const user = await withPassword(email);
  if (!user || !(await sendCode(user.id, "password", email, await language()))) throw new Refused("password.notSent");
}
/** The code came by email, so it also signs in. */
export async function resetCustomerPassword(d: z.output<typeof resetByEmail>): Promise<Person> {
  if (await tooMany("mail-forgot-code", d.email, 12)) throw new Refused("error.tooMany");
  const user = await withPassword(d.email);
  if ((await takeCode(user?.id, "password", d.code)) !== d.email || !user) throw new Refused("error.code");
  await replacePassword(user.id, d.password);
  return enter(d.email, d.password);
}
/** The first password, or another one. Other devices are signed out: somebody may have opened the account with a code from the screen. */
export async function saveMyPassword(me: { id: string; email: string }, d: z.output<typeof myPassword>) {
  if (!(await allowed(`password:${me.id}`, 8))) throw new Refused("error.tooMany");
  const old = await withPassword(me.email), request = { headers: await headers() };
  try {
    if (old) await auth().api.changePassword({ ...request, body: { currentPassword: d.current, newPassword: d.password, revokeOtherSessions: true } });
    else {
      await auth().api.setPassword({ ...request, body: { newPassword: d.password } });
      await auth().api.revokeOtherSessions(request);
    }
  } catch (error) {
    if (isRefusal(error)) throw new Refused("error.password");
    throw error;
  }
}
