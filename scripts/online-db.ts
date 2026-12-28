import { randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { hosts } from "../src/config/portals";
import { isOpenToAll } from "../src/core/test-access";
import { password, username } from "../src/core/accounts";
import { applyMigrations, seed, seedBilling, seedCodes, seedDelivery, seedKasika, seedLoyalty, seedMarketing, seedMessages, seedOrders, seedReports, seedReviews, seedTables, together, type Db } from "./local-db";
import { addAdmin, LOCAL_PASSWORD, seedStaff } from "./seed-accounts";

type Settings = Record<string, string | undefined>;

/** What is missing or wrong, in words. Never shows a value, because everybody with access to Vercel can read the log. */
export function wrongSettings(env: Settings): string[] {
  const wrong: string[] = [], address = env.DATABASE_URL ?? "";
  if (!address) wrong.push("DATABASE_URL is missing.");
  else if (/\[|\]/.test(address)) wrong.push("DATABASE_URL still has [YOUR-PASSWORD] in it. Put the password of the database there, without the brackets.");
  else if (!URL.canParse(address) || !/^postgres(ql)?:$/.test(new URL(address).protocol)) wrong.push("DATABASE_URL is not an address like postgresql://… . Does the password have special characters? Use one with letters and numbers only.");
  else if (/^db\..+\.supabase\.co$/.test(new URL(address).hostname)) wrong.push("DATABASE_URL is the direct address, which Vercel cannot reach. In Supabase choose Connect, Transaction pooler.");
  if (!isOpenToAll(env.STAGING_PASSWORD) && (env.STAGING_PASSWORD ?? "").length < 10)
    wrong.push("STAGING_PASSWORD is missing or shorter than 10 characters. Write a password, or the word open if everybody may see the site.");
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
    if (/^\s*["'].*["']\s*$/.test(value)) return `${key} arrived with quotation marks around it. Remove them.`;
    if (!rule.safeParse(value.trim()).success) return `${key} arrived, but it does not fit. It needs ${hint}.`;
  }
  return env.FIRST_ADMIN_PASSWORD?.trim() === LOCAL_PASSWORD ? "FIRST_ADMIN_PASSWORD is the test password from the public code. Choose another one." : null;
}

/**
 * A new password for an Admin who cannot sign in, or who lost the phone. Whoever can change the settings in Vercel can already
 * reach the whole database, so this gives nobody new rights. The only Admin also gets the username from FIRST_ADMIN_USERNAME. Each value works once, also when the setting is forgotten there.
 */
async function resetAdmin(db: Db, env: Settings): Promise<string> {
  const value = env.RESET_ADMIN_PASSWORD!.trim(), wrong = wrongFirstAdmin({ FIRST_ADMIN_USERNAME: "any.admin", FIRST_ADMIN_PASSWORD: value });
  if (wrong) throw new Error(wrong.replaceAll("FIRST_ADMIN_PASSWORD", "RESET_ADMIN_PASSWORD"));
  await db.exec("create table if not exists setup.used_resets (hash text primary key)");
  for (const { hash } of (await db.query<{ hash: string }>("select hash from setup.used_resets")).rows)
    if (await verifyPassword({ hash, password: value })) return "RESET_ADMIN_PASSWORD was already used, so nothing was changed. Delete it in Vercel.";

  const admins = (await db.query<{ id: string; username: string }>("select u.id, u.username from users u join platform_admins a on a.user_id = u.id")).rows;
  const wanted = env.FIRST_ADMIN_USERNAME?.trim().toLowerCase(), admin = admins.length === 1 ? admins[0] : admins.find((a) => a.username === wanted);
  if (!admin) throw new Error("There are several Admins. Write the one for the new password into FIRST_ADMIN_USERNAME.");
  const name = wanted ? username.safeParse(wanted) : { success: true as const, data: admin.username };
  if (!name.success) throw new Error("FIRST_ADMIN_USERNAME does not fit. It needs 3 to 30 small letters or numbers, such as ana.admin.");
  if (name.data === value.toLowerCase()) throw new Error("FIRST_ADMIN_USERNAME and RESET_ADMIN_PASSWORD are the same. Was the password written into the wrong field?");
  if (name.data !== admin.username) {
    if ((await db.query("select 1 from users where username = $1", [name.data])).rows.length) throw new Error("The username in FIRST_ADMIN_USERNAME belongs to somebody else. Choose another one.");
    await db.query("update users set username = $2, display_username = $2, name = $2, email = $3 where id = $1", [admin.id, name.data, `${name.data}@accounts.invalid`]);
  }
  const hash = await hashPassword(value);
  await db.query("update credentials set password = $2, updated_at = now() where user_id = $1 and provider_id = 'credential'", [admin.id, hash]);
  await db.query("update users set two_factor_enabled = false, disabled = false, updated_at = now() where id = $1", [admin.id]);
  for (const table of ["two_factors", "sessions"]) await db.query(`delete from ${table} where user_id = $1`, [admin.id]);
  await db.exec("delete from rate_limits"); // no waiting after too many tries
  await db.query("insert into audit_log (user_id, action, details) values ($1, 'admin_reset', $2)", [admin.id, JSON.stringify({ username: name.data })]);
  await db.query("insert into setup.used_resets values ($1)", [hash]);
  return `New password set for the Admin "${name.data}". Vercel may hide this name: it is the value of FIRST_ADMIN_USERNAME. Sign in, connect the app again, then delete RESET_ADMIN_PASSWORD in Vercel.`;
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
    if (await isEmpty("shop_tables")) {
      await seedTables(db);
      lines.push("Added the tables of the test shops.");
    }
    if ((await isEmpty("option_groups")) && (await isEmpty("orders"))) {
      await seedOrders(db);
      lines.push("Added sizes, extras and past orders of the test shops.");
    }
    if ((await isEmpty("delivery_maps")) && (await isEmpty("delivery_zones"))) {
      await seedDelivery(db);
      lines.push("Added delivery zones of the test shops.");
    }
    if (await isEmpty("subscription_lines where branch_id::text like '00000000-0000-4000-8000-%'")) {
      await seedBilling(db);
      lines.push("Added subscriptions of the test shops.");
    }
    if (await isEmpty("reviews")) {
      await seedReviews(db);
      lines.push("Added invented reviews of the test shops.");
    }
    if ((await isEmpty("promo_codes")) && (await isEmpty("shop_notices"))) {
      await seedCodes(db);
      lines.push("Added invented promo codes of the test shops.");
    }
    if ((await isEmpty("loyalty_rules")) && (await isEmpty("loyalty_cards"))) {
      await seedLoyalty(db);
      lines.push("Added invented loyalty cards of the test shops.");
    }
    if (await isEmpty("message_stock")) {
      await seedMessages(db);
      lines.push("Gave a few messages to the test shops.");
    }
    if (await isEmpty("ad_campaigns")) {
      await seedMarketing(db);
      lines.push("Added invented places on the home page of the test shops.");
    }
    if (await isEmpty("users")) {
      await seedStaff(db, randomBytes(32).toString("hex")); // nobody knows it
      lines.push("Added the staff of the test shops. Admin sets a new password for the owners, and the owners for their staff.");
    }
    if (await seedReports(db)) lines.push("Added invented orders of the last two months for the reports.");
    if (await seedKasika(db)) lines.push("Added the shop Zlatna Kasika with its menu.");
    if (await isEmpty("platform_admins")) {
      const wrong = wrongFirstAdmin(env);
      if (wrong) throw new Error(`There is no Admin yet. ${wrong}`);
      const name = username.parse(env.FIRST_ADMIN_USERNAME);
      await addAdmin(db, name, name, password.parse(env.FIRST_ADMIN_PASSWORD?.trim()));
      lines.push("Made the first Admin. Now delete FIRST_ADMIN_PASSWORD in Vercel.");
    } else {
      const names = (await db.query<{ username: string }>("select u.username from users u join platform_admins a on a.user_id = u.id order by 1")).rows.map((a) => a.username);
      lines.push(`Admin already exists: ${names.join(", ")}. FIRST_ADMIN_PASSWORD has no effect any more.`);
      if (env.RESET_ADMIN_PASSWORD) lines.push(await resetAdmin(db, env));
    }
    return lines;
  });
