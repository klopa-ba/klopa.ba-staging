import "server-only";
import { systemDb } from "@/db";

/** Accounts of shops and Admin, and accounts that are turned off, are never opened as a customer. */
export async function isStaff(email: string, id?: string) {
  const users = await systemDb().selectFrom("users as u").leftJoin("memberships as m", "m.user_id", "u.id").leftJoin("platform_admins as a", "a.user_id", "u.id")
    .select(["u.disabled", "m.user_id as member", "a.user_id as admin"]).where((e) => (id ? e.or([e("u.email", "=", email), e("u.id", "=", id)]) : e("u.email", "=", email))).execute();
  return users.some((u) => u.disabled || u.member || u.admin);
}

/** Has this person ever signed in with Google? */
export const usesGoogle = async (email: string) =>
  Boolean(await systemDb().selectFrom("credentials as c").innerJoin("users as u", "u.id", "c.user_id").select("c.id").where("c.provider_id", "=", "google").where("u.email", "=", email).executeTakeFirst());
