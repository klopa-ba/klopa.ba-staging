import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/core/accounts";
import { asMember, isLocalDb } from "@/db";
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
