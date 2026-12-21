import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

const ROMA = "00000000-0000-4000-8000-000000000001", SONI = "00000000-0000-4000-8000-000000000002";
const [PIZZERIA, PANONIKA, SONI_HAN] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000010${n}`);
let db: PGlite;
let ids: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  ids = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username, r.id]));
}, 60_000);
afterAll(() => db.close());

type Row = Record<string, unknown>;
/** Runs one query exactly as the server does for this person, then undoes it. */
async function as(username: string | null, query: string, values: unknown[] = []) {
  let result = { rows: [] as Row[], changed: 0 };
  await db.transaction(async (tx) => {
    if (username && !ids[username]) throw new Error(`Unknown test account ${username}`);
    await tx.query("select set_config('app.user_id', $1, true)", [username ? ids[username] : ""]);
    await tx.exec("set local role app_member");
    const r = await tx.query<Row>(query, values);
    result = { rows: r.rows, changed: r.affectedRows ?? 0 };
    await tx.rollback();
  });
  return result;
}
const slugs = async (who: string | null) => (await as(who, "select slug from branches order by slug")).rows.map((r) => r.slug);

describe("which shops a person sees", () => {
  test.each<[string | null, string[]]>([
    ["roma.vlasnik", ["kafe-panonika", "pizzeria-roma"]],
    ["roma.menadzer", ["kafe-panonika", "pizzeria-roma"]],
    ["roma.konobar", ["pizzeria-roma"]],
    ["panonika.tablet", ["kafe-panonika"]],
    ["sonihan.vlasnik", ["soni-han"]],
    ["klopa.admin", ["bistro-park", "kafe-panonika", "kod-nane", "pizzeria-roma", "soni-han"]],
    [null, []],
  ])("%s", async (who, shops) => expect(await slugs(who)).toEqual(shops));

  test.each(["businesses", "branch_services", "branch_types", "memberships", "audit_log", "users"])("nobody without an account reads %s", async (table) =>
    expect((await as(null, `select ${table === "users" ? "id" : "*"} from ${table}`)).rows).toEqual([]));

  test("staff do not see services of another shop", async () =>
    expect((await as("roma.konobar", "select * from branch_services where branch_id = $1", [SONI_HAN])).rows).toEqual([]));
});

describe("accounts", () => {
  test("an owner sees only the accounts of the own business", async () => {
    const rows = (await as("roma.vlasnik", "select username from users order by username")).rows.map((r) => r.username);
    expect(rows).toEqual(["panonika.tablet", "roma.konobar", "roma.kuhinja", "roma.menadzer", "roma.vlasnik"]);
  });
  test("a manager and a waiter see only themselves", async () => {
    for (const who of ["roma.menadzer", "roma.konobar"])
      expect((await as(who, "select username from users")).rows).toEqual([{ username: who }]);
  });
  test("the owner can turn off own staff", async () =>
    expect((await as("roma.vlasnik", "update users set disabled = true where id = $1", [ids["roma.konobar"]])).changed).toBe(1));
  test.each([["roma.vlasnik", "sonihan.vozac"], ["roma.vlasnik", "sonihan.vlasnik"], ["roma.vlasnik", "klopa.admin"], ["roma.vlasnik", "roma.vlasnik"],
    ["roma.menadzer", "roma.konobar"], ["roma.konobar", "roma.konobar"]])("%s cannot change %s", async (who, target) =>
    expect((await as(who, "update users set disabled = true where id = $1", [ids[target]])).changed).toBe(0));

  const give = "insert into memberships (user_id, business_id, branch_id, role) values ($1, $2, $3, $4)";
  test("the owner gives a role in an own shop", async () =>
    expect((await as("roma.vlasnik", give, [ids["roma.konobar"], ROMA, PANONIKA, "waiter"])).changed).toBe(1));
  test.each([
    ["another business", "roma.vlasnik", "roma.konobar", SONI, SONI_HAN, "waiter"],
    ["somebody else's staff", "roma.vlasnik", "sonihan.vozac", ROMA, PIZZERIA, "waiter"],
    ["Admin", "roma.vlasnik", "klopa.admin", ROMA, PIZZERIA, "waiter"],
    ["a second owner", "roma.vlasnik", "roma.konobar", ROMA, null, "owner"],
    ["a manager cannot", "roma.menadzer", "roma.menadzer", ROMA, null, "owner"],
    ["a waiter cannot", "roma.konobar", "roma.konobar", ROMA, PANONIKA, "manager"],
  ])("refused: %s", async (_, who, target, business, shop, role) =>
    expect(as(who, give, [ids[target], business, shop, role])).rejects.toThrow(/row-level security/));
  test("refused: a shop of another business under the own one", () =>
    expect(as("roma.vlasnik", give, [ids["roma.konobar"], ROMA, SONI_HAN, "waiter"])).rejects.toThrow(/foreign key/));
  test("nobody can make themselves Admin", () =>
    expect(as("roma.vlasnik", "insert into platform_admins values ($1)", [ids["roma.vlasnik"]])).rejects.toThrow(/permission denied/));
  test.each(["credentials", "sessions", "two_factors", "verifications", "rate_limits"])("%s is closed, also for Admin", (table) =>
    expect(as("klopa.admin", `select * from ${table}`)).rejects.toThrow(/permission denied/));
});

test("an account that is turned off sees nothing", async () => {
  await db.query("update users set disabled = true where username in ('roma.vlasnik', 'klopa.admin')");
  try {
    expect(await slugs("roma.vlasnik")).toEqual([]);
    expect(await slugs("klopa.admin")).toEqual([]);
  } finally {
    await db.query("update users set disabled = false");
  }
});

describe("activity log", () => {
  const write = "insert into audit_log (user_id, business_id, action) values ($1, $2, 'test')";
  test("own name, own business", async () => expect((await as("roma.konobar", write, [ids["roma.konobar"], ROMA])).changed).toBe(1));
  test("not in another name", () => expect(as("roma.konobar", write, [ids["roma.vlasnik"], ROMA])).rejects.toThrow(/row-level security/));
  test("not for another business", () => expect(as("roma.konobar", write, [ids["roma.konobar"], SONI])).rejects.toThrow(/row-level security/));
  test("only the owner of that business and Admin read it", async () => {
    await db.query(write, [ids["roma.konobar"], ROMA]);
    const count = async (who: string) => (await as(who, "select id from audit_log")).rows.length;
    expect([await count("roma.vlasnik"), await count("klopa.admin"), await count("roma.menadzer"), await count("sonihan.vlasnik")]).toEqual([1, 1, 0, 0]);
  });
  test.each(["update audit_log set action = 'x'", "delete from audit_log"])("nobody can %s", (query) =>
    expect(as("klopa.admin", query)).rejects.toThrow(/permission denied/));
});
