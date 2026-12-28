import "server-only";
import { APIError } from "better-auth/api";
import { cookies, headers } from "next/headers";
import { sql } from "kysely";
import type { z } from "zod";
import { CODE_ON_SCREEN } from "@/config/sign-in";
import { phoneKey } from "@/core/bookings";
import type { checkCode, details, firstDetails, heart } from "@/core/customer";
import { systemDb } from "@/db";
import { fill, isLang, LANG_COOKIE, translator } from "@/i18n/texts";
import { isStaff, usesGoogle, usesPassword } from "./account-kind";
import { NotAllowed, Refused } from "./accounts";
import { auth } from "./auth";
import { allowed, visitorAddress } from "./limits";
import { adoptCards } from "./loyalty";
import { sendMail } from "./mail";
import { markMessagesRead } from "./messages";

/* Sign-in and profile of a customer. Customers have no rights in the database, so every function here works only with the id
   of the person who is signed in (getCustomer in access.ts). Staff and Admin accounts cannot be opened this way. */

/** A code on the screen proves nothing, so an account that uses Google opens only with Google. Whoever chose a password signs in with it (password.ts). */
async function mayUseCode(email: string) {
  if (await isStaff(email)) throw new Refused("login.staff");
  if (CODE_ON_SCREEN && (await usesGoogle(email))) throw new Refused("login.useGoogle");
  if (await usesPassword(email)) throw new Refused("login.usePassword");
}
const tooMany = async (what: string, email: string) => {
  const address = await visitorAddress();
  return !(await allowed(`${what}:${address}`, 30)) || !(await allowed(`${what}:${email}`, 8));
};

/** Makes a code for this address. It is valid for 10 minutes and 5 tries. While CODE_ON_SCREEN is on, it comes back for the screen and no email is sent. Otherwise it goes only by email. */
export async function askForCode(email: string): Promise<string | undefined> {
  if (await tooMany("mail", email)) throw new Refused("error.tooMany");
  await mayUseCode(email);
  const code = await auth().api.createVerificationOTP({ body: { email, type: "sign-in" } });
  if (CODE_ON_SCREEN) return code;
  const chosen = (await cookies()).get(LANG_COOKIE)?.value, t = translator(isLang(chosen) ? chosen : "bs");
  if (!(await sendMail({ use: "codes", to: email, subject: fill(t("mail.codeSubject"), { n: code }), big: code, text: [fill(t("mail.codeFor"), { n: email }), t("mail.codeValid"), t("mail.codeIgnore")] }))) throw new Refused("login.notSent");
}

/** The right code signs in. Somebody new gets an account, and then fills in the name and phone. */
export async function signInWithCode(d: z.output<typeof checkCode>): Promise<{ id: string; name: string; ready: boolean }> {
  if (await tooMany("mail-code", d.email)) throw new Refused("error.tooMany");
  await mayUseCode(d.email);
  try {
    const { user } = await auth().api.signInEmailOTP({ body: { email: d.email, otp: d.code.replace(/\s/g, "") }, headers: await headers() });
    const known = await systemDb().selectFrom("customers").select("user_id").where("user_id", "=", user.id).executeTakeFirst();
    return { id: user.id, name: user.name, ready: Boolean(known) };
  } catch (error) {
    if (error instanceof APIError && error.statusCode < 500) throw new Refused("login.badCode");
    throw error;
  }
}

/** One phone number belongs to one customer. */
async function saving<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new Refused("error.phoneTaken");
    throw error;
  }
}
export const saveFirstDetails = (me: string, d: Omit<z.output<typeof firstDetails>, "password" | "news">) =>
  saving(() => systemDb().transaction().execute(async (tx) => {
    const done = await tx.insertInto("customers").values({ user_id: me, phone: d.phone, phone_key: phoneKey(d.phone), offers: d.offers }).onConflict((c) => c.column("user_id").doNothing()).executeTakeFirst();
    if (done.numInsertedOrUpdatedRows) await adoptCards(tx, me, phoneKey(d.phone));
    await tx.updateTable("users").set({ name: d.name, updated_at: new Date() }).where("id", "=", me).execute();
  }));
export const saveMyDetails = (me: string, d: z.output<typeof details>) =>
  saving(() => systemDb().transaction().execute(async (tx) => {
    const done = await tx.updateTable("customers").set({ phone: d.phone, phone_key: phoneKey(d.phone) }).where("user_id", "=", me).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await tx.updateTable("users").set({ name: d.name, updated_at: new Date() }).where("id", "=", me).execute();
  }));
export const saveMyPhoto = (me: string, d: { photo: string | null }) => systemDb().updateTable("customers").set({ photo: d.photo }).where("user_id", "=", me).execute();
export const saveMyOffers = (me: string, d: { on: boolean }) => systemDb().updateTable("customers").set({ offers: d.on }).where("user_id", "=", me).execute();
/** Also counts the messages of shops as opened. */
export async function markMySeen(me: string) {
  await systemDb().updateTable("customers").set({ seen_at: new Date() }).where("user_id", "=", me).execute();
  await markMessagesRead(me);
}

// ---------- Favourite shops ----------
export async function setHeart(me: string, d: z.output<typeof heart>) {
  const shop = await systemDb().selectFrom("branches").select("id").where("slug", "=", d.slug).where("status", "=", "active").executeTakeFirst();
  if (!shop) throw new Refused("venue.goneTitle");
  if (d.on) await systemDb().insertInto("favourites").values({ user_id: me, branch_id: shop.id }).onConflict((c) => c.doNothing()).execute();
  else await systemDb().deleteFrom("favourites").where("user_id", "=", me).where("branch_id", "=", shop.id).execute();
}
export const myFavourites = async (me: string | undefined) => new Set(me ? (await systemDb().selectFrom("favourites").select("branch_id").where("user_id", "=", me).orderBy("created_at", "desc").execute()).map((f) => f.branch_id) : []);

/** The same rule as for reservations: Klopa blocks a number everywhere, a shop only at itself. */
export const isBlocked = async (key: string, branch?: string) =>
  Boolean(key && (await systemDb().selectFrom("phone_blocks").select(sql`1`.as("x")).where("phone_key", "=", key).where((e) => (branch ? e.or([e("branch_id", "is", null), e("branch_id", "=", branch)]) : e("branch_id", "is", null))).executeTakeFirst()));
