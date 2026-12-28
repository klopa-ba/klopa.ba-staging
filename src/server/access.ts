import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/core/accounts";
import { asMember, isLocalDb, systemDb } from "@/db";
import { auth } from "./auth";

const ADMIN_HOURS = 12;

/** Uses cookies() and not headers(): only cookies() already has the new session when an action has just changed it. */
const currentSession = cache(async () => {
  const cookie = (await cookies()).getAll().map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  return auth().api.getSession({ headers: new Headers({ cookie }) });
});

/** Admin always needs a code from an app. Only on our own computers it can be left out, to test faster. */
export const needsSecondFactor = () => !isLocalDb() || process.env.REQUIRE_SECOND_FACTOR === "1";

/* get… is for actions and gives null for everybody else. require… is for pages and opens the sign-in page. */

/**
 * The customer who is signed in on the guest website. `ready` is false until the name and phone are filled in, and then nothing can be ordered yet.
 * Customers have no rights in the database: the server works for them, and always filters by this id.
 */
export const getCustomer = cache(async () => {
  const session = await currentSession();
  if (!session) return null;
  const row = await systemDb().selectFrom("users as u").leftJoin("customers as c", "c.user_id", "u.id")
    .select(["u.id", "u.name", "u.email", "c.phone", "c.phone_key", "c.offers", "c.photo", "c.seen_at", "c.news_at"]).where("u.id", "=", session.user.id).where("u.disabled", "=", false)
    .where((e) => e.not(e.exists(e.selectFrom("memberships as m").select("m.user_id").whereRef("m.user_id", "=", "u.id")))).where((e) => e.not(e.exists(e.selectFrom("platform_admins as a").select("a.user_id").whereRef("a.user_id", "=", "u.id")))).executeTakeFirst();
  if (!row) return null;
  const { id, name, email, phone, phone_key, offers, photo, seen_at, news_at } = row;
  return { id, name, email, ready: phone !== null, /** Only while the name and phone are missing, for the sign-in window. */ half: phone === null ? { email, name } : undefined, phone: phone ?? "", phoneKey: phone_key ?? "", offers: offers ?? false, news: news_at !== null, photo, seenAt: seen_at ?? new Date(0) };
});
export type Me = NonNullable<Awaited<ReturnType<typeof getCustomer>>>;
/** Only with a name and phone. */
export const getReadyCustomer = async () => { const me = await getCustomer(); return me?.ready ? me : null; };

/** The signed-in person of a shop, with fresh rights on every request. */
export const getMember = cache(async () => {
  const session = await currentSession();
  if (!session) return null;
  const { id, name } = session.user;
  const roles = await asMember(id, async (db) => {
    const active = await db.selectFrom("users").select("id").where("id", "=", id).where("disabled", "=", false).executeTakeFirst();
    return active ? db.selectFrom("memberships").select(["business_id", "branch_id", "role"]).where("user_id", "=", id).execute() : [];
  });
  if (!roles.length) return null;
  return { id, name, roles: roles.map((r) => ({ ...r, role: r.role as Role })), isOwner: roles.some((r) => r.role === "owner") };
});

export const requireMember = async () => (await getMember()) ?? redirect("/sign-in");

export const requireOwner = async () => {
  const me = await requireMember();
  if (!me.isOwner) redirect("/");
  return me;
};

/** Signed in as Admin, but maybe still without the second check. Only for the page that sets it up. */
export const getAdminPassword = cache(async () => {
  const session = await currentSession();
  if (!session || Date.now() - session.session.createdAt.getTime() > ADMIN_HOURS * 3_600_000) return null;
  const { id, name } = session.user;
  const isAdmin = await asMember(id, (db) => db.selectFrom("platform_admins").select("user_id").where("user_id", "=", id).executeTakeFirst());
  if (!isAdmin) return null;
  return { id, name, protected: session.user.twoFactorEnabled === true };
});

export const requireAdminPassword = async () => (await getAdminPassword()) ?? redirect("/sign-in");

export const getAdmin = async () => {
  const me = await getAdminPassword();
  return me && (me.protected || !needsSecondFactor()) ? me : null;
};

export const requireAdmin = async () => {
  const me = await requireAdminPassword();
  if (!me.protected && needsSecondFactor()) redirect("/protect");
  return me;
};
