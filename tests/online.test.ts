import { PGlite } from "@electric-sql/pglite";
import { verifyPassword } from "better-auth/crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { onlineConnection } from "@/db/online";
import { portalFor } from "@/config/portals";
import { portalLines, prepareOnline, wrongFirstAdmin, wrongSettings } from "../scripts/online-db";
import { LOCAL_PASSWORD } from "../scripts/seed-accounts";

const ADMIN = { FIRST_ADMIN_USERNAME: "prvi.admin", FIRST_ADMIN_PASSWORD: "samo-za-ovaj-test" };
let db: PGlite;
const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;

/** Like Supabase: the owner of the tables is not a superuser, and new tables are open by default. */
beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  await db.exec(`create role owner_like_supabase login createrole bypassrls;
    grant anon, authenticated, service_role to owner_like_supabase;
    grant create on database ${(await db.query<{ d: string }>("select current_database() as d")).rows[0].d} to owner_like_supabase;
    grant all on schema public to owner_like_supabase with grant option;
    set session authorization owner_like_supabase;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
}, 60_000);
afterAll(() => db.close());

describe("the online database", () => {
  test("without an Admin nothing is changed", async () => {
    await expect(prepareOnline(db, {})).rejects.toThrow("FIRST_ADMIN_USERNAME");
    await expect(prepareOnline(db, { ...ADMIN, FIRST_ADMIN_PASSWORD: LOCAL_PASSWORD })).rejects.toThrow("FIRST_ADMIN_PASSWORD");
    expect((await db.query("select 1 from pg_tables where schemaname = 'public'")).rows).toEqual([]);
  });

  test("the first time adds tables, shops, staff and Admin", async () => {
    await prepareOnline(db, ADMIN);
    expect([await count("branches"), await count("users"), await count("platform_admins")]).toEqual([5, 11, 1]);
  });

  test("the public test password opens no account", async () => {
    const { rows } = await db.query<{ password: string }>("select password from credentials");
    expect(await Promise.all(rows.map((r) => verifyPassword({ hash: r.password, password: LOCAL_PASSWORD })))).not.toContain(true);
  });

  test("the next time changes nothing, also with another Admin password", async () => {
    await db.query("delete from closed_days");
    const before = (await db.query("select * from credentials order by id")).rows;
    const lines = await prepareOnline(db, { ...ADMIN, FIRST_ADMIN_USERNAME: "drugi.admin", FIRST_ADMIN_PASSWORD: "neka-druga-lozinka" });
    expect(lines[0]).toBe("The tables are up to date.");
    expect((await db.query("select * from credentials order by id")).rows).toEqual(before);
  });

  test("a new Admin password works once and removes the lost phone", async () => {
    const admin = async () => (await db.query<{ id: string; password: string; two: boolean }>(
      "select u.id, c.password, u.two_factor_enabled as two from users u join platform_admins a on a.user_id = u.id join credentials c on c.user_id = u.id")).rows[0];
    const { id } = await admin(), others = "select password from credentials where user_id <> $1 order by id", before = (await db.query(others, [id])).rows;
    await db.query("update users set two_factor_enabled = true where id = $1", [id]);
    await db.query("insert into two_factors (id, user_id, secret, backup_codes) values (gen_random_uuid(), $1, 'x', 'x')", [id]);
    await db.query("insert into sessions (id, token, user_id, expires_at) values (gen_random_uuid(), 'x', $1, now() + interval '1 day')", [id]);
    await db.query("insert into rate_limits values ('sign-in:x', 9, now() + interval '9 minutes')");
    const env = { ...ADMIN, RESET_ADMIN_PASSWORD: " nova-admin-lozinka " };

    await expect(prepareOnline(db, { ...ADMIN, RESET_ADMIN_PASSWORD: "kratka" })).rejects.toThrow("RESET_ADMIN_PASSWORD arrived");
    expect((await admin()).two).toBe(true);

    expect((await prepareOnline(db, env)).at(-1)).toContain('"prvi.admin"');
    const now = await admin();
    expect([now.two, await verifyPassword({ hash: now.password, password: "nova-admin-lozinka" })]).toEqual([false, true]);
    expect([await count("two_factors"), await count("sessions"), await count("rate_limits")]).toEqual([0, 0, 0]);
    expect((await db.query(others, [id])).rows).toEqual(before); // nobody else changed

    // The username was wrong too.
    const rename = { FIRST_ADMIN_USERNAME: "Ana.Admin", RESET_ADMIN_PASSWORD: "treca-admin-lozinka" };
    await expect(prepareOnline(db, { ...rename, FIRST_ADMIN_USERNAME: "roma.vlasnik" })).rejects.toThrow("somebody else");
    await expect(prepareOnline(db, { ...rename, FIRST_ADMIN_USERNAME: rename.RESET_ADMIN_PASSWORD })).rejects.toThrow("are the same");
    await prepareOnline(db, rename);
    expect((await db.query("select username, name, email from users where id = $1", [id])).rows).toEqual([{ username: "ana.admin", name: "ana.admin", email: "ana.admin@accounts.invalid" }]);
    expect(await count("platform_admins")).toBe(1);

    // Admin chooses another password later. A forgotten setting must not bring the old one back.
    await db.query("update credentials set password = 'changed' where user_id = $1", [id]);
    expect((await prepareOnline(db, env)).at(-1)).toContain("already used");
    expect((await admin()).password).toBe("changed");
  });

  test("visitors cannot change a table or read accounts", async () => {
    const { rows } = await db.query(`select c.relname, r.name, p.name as may from pg_class c, unnest(array['anon', 'authenticated']) as r(name), unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p(name)
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege(r.name, c.oid, p.name)`);
    expect(rows).toEqual([]);
    for (const table of ["users", "credentials", "sessions", "businesses"])
      await expect(db.transaction(async (tx) => { await tx.exec("set local role anon"); await tx.query(`select * from ${table}`); })).rejects.toThrow("permission denied");
  });

  test("the server can work as a signed-in person", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set local role app_member");
      return (await tx.query("select * from branches")).rows;
    });
    expect(rows).toEqual([]); // nobody signed in, so no shops
  });
});

const GOOD = { DATABASE_URL: "postgresql://postgres.abc:Tajna1@aws-0-eu-central-1.pooler.supabase.com:6543/postgres", STAGING_PASSWORD: "duga-lozinka", AUTH_SECRET: "x".repeat(64) };
describe("addresses of the portals", () => {
  const ADDRESS = "klopa-x-admin.vercel.app";
  test.each([ADDRESS, `https://${ADDRESS}`, `https://${ADDRESS}/`, ` ${ADDRESS.toUpperCase()} `, `"${ADDRESS}"`, `other.example.com, ${ADDRESS}`])("%s opens Admin", (ADMIN_HOSTS) => {
    expect(portalFor(ADDRESS, { ADMIN_HOSTS })).toBe("admin");
    expect(portalFor("klopa-x.vercel.app", { ADMIN_HOSTS })).toBe("web");
    expect(portalFor(`evil-${ADDRESS}`, { ADMIN_HOSTS })).toBe("web");
  });
  test("the log names them, but never something that looks like a password", () => {
    expect(portalLines({ ADMIN_HOSTS: `https://${ADDRESS}/`, BUSINESS_HOSTS: "Tajna1Lozinka" })).toEqual([
      "Business opens at: (not a web address, check BUSINESS_HOSTS)", `Admin opens at: ${ADDRESS}`]);
    expect(portalLines({})[0]).toContain("BUSINESS_HOSTS did not arrive");
  });
});

describe("settings", () => {
  test("good ones", () => expect(wrongSettings(GOOD)).toEqual([]));
  test("open to everybody", () => expect(wrongSettings({ ...GOOD, STAGING_PASSWORD: "open" })).toEqual([]));
  test("missing ones are all named", () => expect(wrongSettings({}).map((w) => w.split(" ")[0])).toEqual(["DATABASE_URL", "STAGING_PASSWORD", "AUTH_SECRET"]));
  test.each([
    ["postgresql://postgres.abc:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:6543/postgres", "YOUR-PASSWORD"],
    ["postgresql://postgres:Tajna1@db.abc.supabase.co:5432/postgres", "Transaction pooler"],
    ["https://abc.supabase.co", "postgresql://"],
  ])("a wrong address is explained", (DATABASE_URL, text) => {
    const [message] = wrongSettings({ ...GOOD, DATABASE_URL });
    expect(message).toContain(text);
    expect(message).not.toContain("Tajna1");
  });
  test.each([
    [{ FIRST_ADMIN_PASSWORD: undefined, FIRST_ADMIN_PASWORD: "tajna-vrijednost" }, "did not arrive", "FIRST_ADMIN_PASWORD"],
    [{ FIRST_ADMIN_PASSWORD: "" }, "it is empty", ""],
    [{ FIRST_ADMIN_PASSWORD: '"neka-duga-lozinka"' }, "quotation marks", ""],
    [{ FIRST_ADMIN_PASSWORD: "kratka   \n    " }, "10 to 128", ""],
    [{ FIRST_ADMIN_PASSWORD: "kratka" }, "10 to 128", ""],
    [{ FIRST_ADMIN_PASSWORD: LOCAL_PASSWORD }, "test password from the public code", ""],
    [{ FIRST_ADMIN_USERNAME: "Ana Admin" }, "FIRST_ADMIN_USERNAME arrived", ""],
  ])("a wrong first Admin is explained without the value", (change, text, also) => {
    const message = wrongFirstAdmin({ ...ADMIN, ...change });
    expect(message).toContain(text);
    expect(message).toContain(also);
    for (const secret of ["tajna-vrijednost", "kratka", LOCAL_PASSWORD, ADMIN.FIRST_ADMIN_PASSWORD]) expect(message).not.toContain(secret);
  });
  test("a good first Admin", () => expect(wrongFirstAdmin(ADMIN)).toBeNull());
  test("the connection is encrypted, whatever the address says", () => {
    const c = onlineConnection(`${GOOD.DATABASE_URL}?sslmode=disable`);
    expect(c.ssl).toBeTruthy();
    expect(c.connectionString).not.toContain("sslmode");
  });
});
