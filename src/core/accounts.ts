import { z } from "zod";
import type { TextKey } from "@/i18n/texts";
import { email } from "./bookings";

/** Roles that an owner can give. "owner" itself is given only by Klopa. */
export const STAFF_ROLES = ["manager", "waiter", "kitchen", "driver"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = StaffRole | "owner";

/** Never a real account. Sign-in checks against it when the username is wrong, so the answer takes equally long. */
export const NOBODY = "nobody";

export const username = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,29}$/).refine((x) => x !== NOBODY);
export const password = z.string().min(10).max(128);

type Place = { business_id: string; id: string };
/** The role of a person in one shop. An owner has it in all shops of the business. */
export const roleIn = (roles: { business_id: string; branch_id: string | null; role: Role }[], shop: Place) =>
  roles.find((r) => r.branch_id === shop.id || (!r.branch_id && r.business_id === shop.business_id))?.role;
export const canManage = (role?: Role) => role === "owner" || role === "manager";
/** Works with reservations and sees who comes. PostgreSQL checks the same in private.hosts_branch. */
export const canHost = (role?: Role) => canManage(role) || role === "waiter";
/** Works with orders: everybody except drivers. */
export const canServe = (role?: Role) => canHost(role) || role === "kitchen";

const access = { role: z.enum(STAFF_ROLES), branches: z.array(z.uuid()).min(1).max(50) };
/**
 * What a form gets back from the server. `go` is the page that the browser opens next.
 * Do not use redirect() in an action: Next.js then loads the page from the wrong portal.
 */
export type ActionResult = { error?: TextKey; done?: true; go?: string; /** What to put into "{n}" of the message. */ n?: string; /** How many favourites Klopa told about a new offer. */ told?: number };

export const newAccount = z.object({ name: z.string().trim().min(2).max(60), username, password, ...access });
export const changedAccess = z.object({ user: z.uuid(), ...access });
export const newPassword = z.object({ user: z.uuid(), password });
/** Changes of an Admin account also need the own password of the Admin who does it. */
const own = z.string().min(1).max(128);
export const newAdmin = z.object({ name: z.string().trim().min(2).max(60), username, password, own });
export const adminPassword = newPassword.extend({ own });
/** Forgotten password: the email of an owner or staff member, and the way in with a code. */
export const passwordEmail = z.object({ email, own });
export const emailCode = z.object({ code: z.string().trim().max(12) });
/** Any text, so the answer does not say what is wrong with a name. */
export const forgotName = z.object({ username: z.string().trim().toLowerCase().max(60) });
export const resetByName = forgotName.extend({ password }).extend(emailCode.shape);
export const switchedAccount = z.object({ user: z.uuid(), disabled: z.enum(["true", "false"]).transform((x) => x === "true") });
export const switchedAdmin = switchedAccount.extend({ own });
