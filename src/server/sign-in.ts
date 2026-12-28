import "server-only";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { NOBODY } from "@/core/accounts";
import { asMember, systemDb } from "@/db";
import type { TextKey } from "@/i18n/texts";
import { writeLog } from "./accounts";
import { auth } from "./auth";
import { allowed, visitorAddress } from "./limits";

type Result = { error: TextKey } | { ok: true; needsCode: boolean };

/** Better Auth says no, for example to a wrong password. Its own failures (500) are real errors and must appear in the log. */
export const isRefusal = (error: unknown) => error instanceof APIError && error.statusCode < 500;

/** The same answer for every reason, so nobody can find out which usernames exist. */
export async function signIn(portal: "business" | "admin", username: string, password: string): Promise<Result> {
  const address = await visitorAddress(), name = username.trim().toLowerCase();
  if (!(await allowed(`sign-in:${address}`, 60)) || !(await allowed(`sign-in:${address}:${name.slice(0, 40)}`, 8))) return { error: "error.tooMany" };

  const user = await systemDb().selectFrom("users as u").leftJoin("platform_admins as a", "a.user_id", "u.id")
    .select(["u.id", "u.disabled", "a.user_id as admin"]).where("u.username", "=", name).executeTakeFirst();
  const fits = user && !user.disabled && Boolean(user.admin) === (portal === "admin");
  try {
    const result = await auth().api.signInUsername({ body: { username: fits ? name : NOBODY, password }, headers: await headers() });
    if (!fits || !result) return { error: "error.signIn" };
    if ("twoFactorRedirect" in result) return { ok: true, needsCode: true };
    await logSignIn(user.id);
    return { ok: true, needsCode: false };
  } catch (error) {
    if (isRefusal(error)) return { error: "error.signIn" };
    throw error;
  }
}

/** The second check: 6 digits from the app, or a backup code. */
export async function confirmCode(code: string): Promise<Result> {
  if (!(await allowed(`code:${await visitorAddress()}`, 20))) return { error: "error.tooMany" };
  const text = code.replace(/\s/g, ""), request = { body: { code: text }, headers: await headers() };
  try {
    const { user } = /^\d{6}$/.test(text) ? await auth().api.verifyTOTP(request) : await auth().api.verifyBackupCode(request);
    await logSignIn(user.id);
    return { ok: true, needsCode: false };
  } catch (error) {
    if (isRefusal(error)) return { error: "error.code" };
    throw error;
  }
}

export async function changeOwnPassword(me: { id: string }, business: string | null, currentPassword: string, newPassword: string): Promise<{ error: TextKey } | { ok: true }> {
  if (!(await allowed(`password:${me.id}`, 8))) return { error: "error.tooMany" };
  try {
    await auth().api.changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: await headers() });
  } catch (error) {
    if (isRefusal(error)) return { error: "error.password" };
    throw error;
  }
  await asMember(me.id, (tx) => writeLog(tx, me.id, business, "own_password"));
  return { ok: true };
}

/** Starts the protection of an Admin account. It counts only after the first right code. */
export async function startProtection(me: { id: string }, password: string) {
  if (!(await allowed(`password:${me.id}`, 8))) return { error: "error.tooMany" as TextKey };
  try {
    const result = await auth().api.enableTwoFactor({ body: { password }, headers: await headers() });
    if (!("totpURI" in result)) throw new Error("The sign-in library did not return a key for the app.");
    return { uri: result.totpURI, backupCodes: result.backupCodes };
  } catch (error) {
    if (isRefusal(error)) return { error: "error.password" as TextKey };
    throw error;
  }
}

export const signOut = async () => auth().api.signOut({ headers: await headers() });

const logSignIn = (id: string) =>
  asMember(id, async (tx) => {
    const role = await tx.selectFrom("memberships").select("business_id").where("user_id", "=", id).executeTakeFirst();
    await writeLog(tx, id, role?.business_id ?? null, "sign_in");
  });
