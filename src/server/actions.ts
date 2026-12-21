"use server";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import QRCode from "qrcode";
import type { z } from "zod";
import { portalFor } from "@/config/portals";
import { changedAccess, newAccount, newPassword, password, switchedAccount, type ActionResult } from "@/core/accounts";
import type { TextKey } from "@/i18n/texts";
import { getAdmin, getAdminPassword, getMember } from "./access";
import { changeAccess, createAccount, NotAllowed, setPassword, switchAccount } from "./accounts";
import { changeOwnPassword, confirmCode, signIn, signOut, startProtection } from "./sign-in";

/* Everything here can be called by anybody from the internet. So each action checks the person and the input itself. */

type Protection = ActionResult & { picture?: string; key?: string; backupCodes?: string[] };

const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value.slice(0, 200) : "";
};
const portal = async () => portalFor((await headers()).get("host"));

export async function signInAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const where = await portal();
  if (where === "web") return { error: "error.notAllowed" };
  const result = await signIn(where, text(data, "username"), text(data, "password"));
  if ("error" in result) return result;
  return { go: result.needsCode ? "/sign-in/code" : "/" };
}

export async function confirmCodeAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const result = await confirmCode(text(data, "code"));
  return "error" in result ? result : { go: "/" };
}

export async function signOutAction(): Promise<ActionResult> {
  await signOut();
  return { go: "/sign-in" };
}

export async function startProtectionAction(_: Protection, data: FormData): Promise<Protection> {
  const me = await getAdminPassword();
  if (!me || me.protected) return { go: "/" };
  const result = await startProtection(me, text(data, "password"));
  if (result.error !== undefined) return { error: result.error };
  return {
    picture: await QRCode.toDataURL(result.uri, { margin: 1, width: 440 }),
    key: new URL(result.uri).searchParams.get("secret") ?? "",
    backupCodes: result.backupCodes,
  };
}

export async function changePasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const isAdmin = (await portal()) === "admin";
  const me = isAdmin ? await getAdmin() : await getMember();
  if (!me) return { go: "/sign-in" };
  const next = password.safeParse(data.get("password"));
  if (!next.success) return { error: "error.newPassword" };
  const result = await changeOwnPassword(me, "roles" in me ? me.roles[0].business_id : null, text(data, "current"), next.data);
  return "error" in result ? result : { done: true };
}

const FIELD_ERRORS: Record<string, TextKey> = { name: "error.name", username: "error.username", password: "error.newPassword", branches: "error.branches" };

/** Checks the owner and the input, does the work and turns known failures into a message. */
async function asOwner<S extends z.ZodType>(schema: S, data: FormData, work: (me: string, input: z.output<S>) => Promise<unknown>): Promise<ActionResult> {
  const me = await getMember();
  if (!me?.isOwner) return { go: "/" };
  const input = schema.safeParse({ ...Object.fromEntries(data), branches: data.getAll("branches") });
  if (!input.success) return { error: FIELD_ERRORS[String(input.error.issues[0].path[0])] ?? "error.notAllowed" };
  try {
    await work(me.id, input.data);
  } catch (error) {
    if (error instanceof NotAllowed) return { error: "error.notAllowed" };
    const code = (error as { code?: string }).code;
    if (code === "42501") return { error: "error.notAllowed" }; // refused by PostgreSQL
    if (code === "23505") return { error: "error.taken" };
    throw error;
  }
  refresh();
  return { done: true };
}

export const createAccountAction = async (_: ActionResult, data: FormData) => asOwner(newAccount, data, createAccount);
export const changeAccessAction = async (_: ActionResult, data: FormData) => asOwner(changedAccess, data, changeAccess);
export const setPasswordAction = async (_: ActionResult, data: FormData) => asOwner(newPassword, data, setPassword);
export const switchAccountAction = async (_: ActionResult, data: FormData) => asOwner(switchedAccount, data, switchAccount);
