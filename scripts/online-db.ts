import { randomBytes } from "node:crypto";
import { hosts } from "../src/config/portals";
import { password, username } from "../src/core/accounts";
import { applyMigrations, seed, together, type Db } from "./local-db";
import { addAdmin, LOCAL_PASSWORD, seedStaff } from "./seed-accounts";

type Settings = Record<string, string | undefined>;

/** What is missing or wrong, in words. Never shows a value, because everybody with access to Vercel can read the log. */
export function wrongSettings(env: Settings): string[] {
  const wrong: string[] = [], address = env.DATABASE_URL ?? "";
  if (!address) wrong.push("DATABASE_URL is missing.");
  else if (/\[|\]/.test(address)) wrong.push("DATABASE_URL still has [YOUR-PASSWORD] in it. Put the password of the database there, without the brackets.");
  else if (!URL.canParse(address) || !/^postgres(ql)?:$/.test(new URL(address).protocol)) wrong.push("DATABASE_URL is not an address like postgresql://… . Does the password have special characters? Use one with letters and numbers only.");
  else if (/^db\..+\.supabase\.co$/.test(new URL(address).hostname)) wrong.push("DATABASE_URL is the direct address, which Vercel cannot reach. In Supabase choose Connect, Transaction pooler.");
  if ((env.STAGING_PASSWORD ?? "").length < 10) wrong.push("STAGING_PASSWORD is missing or shorter than 10 characters.");
  if ((env.AUTH_SECRET ?? "").length < 32) wrong.push("AUTH_SECRET is missing or shorter than 32 characters.");
  if (env.STAGING_PASSWORD === LOCAL_PASSWORD) wrong.push("STAGING_PASSWORD is the test password from the public code. Choose another one.");
  return wrong;
}

/** Which address opens which portal. Shows only real web addresses, in case somebody pasted a password into the wrong field. */
export function portalLines(env: Settings): string[] {
  const show = (key: string) => {
    const list = hosts(env[key]);
    if (!list.length) return `${env[key] === undefined ? `${key} did not arrive` : `${key} is empty`}, so this portal has no address. Only the guest site opens.`;
    return list.map((h) => (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) ? h : `(not a web address, check ${key})`)).join(", ");
  };
  return [`Business opens at: ${show("BUSINESS_HOSTS")}`, `Admin opens at: ${show("ADMIN_HOSTS")}`];
}

/** Why the first Admin cannot be made, or null. Names similar settings, to find a typing mistake, but never a value. */
export function wrongFirstAdmin(env: Settings): string | null {
  for (const [key, rule, hint] of [["FIRST_ADMIN_USERNAME", username, "3 to 30 small letters or numbers, such as ana.admin"], ["FIRST_ADMIN_PASSWORD", password, "10 to 128 characters"]] as const) {
    const value = env[key];
    if (value === undefined) {
      const similar = Object.keys(env).filter((k) => /admin/i.test(k) && k !== "ADMIN_HOSTS" && env[k] !== undefined);
      return `${key} did not arrive. Check that the name is exactly this and that it is on for Production. Settings with "admin" in the name that did arrive: ${similar.join(", ") || "none"}.`;
    }
    if (!value.trim()) return `${key} arrived, but it is empty. Write the value again and save.`;
    if (!rule.safeParse(value).success) return `${key} arrived, but it does not fit. It needs ${hint}.`;
  }
  return env.FIRST_ADMIN_PASSWORD === LOCAL_PASSWORD ? "FIRST_ADMIN_PASSWORD is the test password from the public code. Choose another one." : null;
}

/** Tables, test shops and the first Admin. Safe to run again: it only adds what is missing. */
export const prepareOnline = (db: Db, env: Settings) =>
  together(db, async () => {
    await db.query("select 1 from pg_advisory_xact_lock(20261221)"); // two builds at the same time wait for each other
    const lines: string[] = [], added = await applyMigrations(db, "setup");
    lines.push(added.length ? `New migrations: ${added.join(", ")}` : "The tables are up to date.");
    const isEmpty = async (table: string) => !(await db.query(`select 1 from ${table} limit 1`)).rows.length;

    if (await isEmpty("businesses")) {
      await seed(db);
      lines.push("Added the 5 test shops.");
    }
    if (await isEmpty("users")) {
      await seedStaff(db, randomBytes(32).toString("hex")); // nobody knows it
      lines.push("Added the staff of the test shops. Admin sets a new password for the owners, and the owners for their staff.");
    }
    if (await isEmpty("platform_admins")) {
      const wrong = wrongFirstAdmin(env);
      if (wrong) throw new Error(`There is no Admin yet. ${wrong}`);
      const name = username.parse(env.FIRST_ADMIN_USERNAME);
      await addAdmin(db, name, name, password.parse(env.FIRST_ADMIN_PASSWORD));
      lines.push("Made the first Admin. Now delete FIRST_ADMIN_PASSWORD in Vercel.");
    } else if (env.FIRST_ADMIN_PASSWORD) lines.push("There is already an Admin. Delete FIRST_ADMIN_PASSWORD in Vercel, it is not needed any more.");
    return lines;
  });
