import { randomBytes } from "node:crypto";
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
      const name = username.safeParse(env.FIRST_ADMIN_USERNAME ?? ""), secret = password.safeParse(env.FIRST_ADMIN_PASSWORD ?? "");
      if (!name.success) throw new Error("There is no Admin yet. Set FIRST_ADMIN_USERNAME: 3 to 30 small letters or numbers, such as ana.admin");
      if (!secret.success || secret.data === LOCAL_PASSWORD) throw new Error("There is no Admin yet. Set FIRST_ADMIN_PASSWORD: at least 10 characters, and not the test password from the code.");
      await addAdmin(db, name.data, name.data, secret.data);
      lines.push("Made the first Admin. Now delete FIRST_ADMIN_PASSWORD in Vercel.");
    } else if (env.FIRST_ADMIN_PASSWORD) lines.push("There is already an Admin. Delete FIRST_ADMIN_PASSWORD in Vercel, it is not needed any more.");
    return lines;
  });
