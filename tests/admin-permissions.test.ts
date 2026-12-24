import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { companyData, listItem, newKey, note, platformRules, servicesPublished, servicesState } from "../src/core/admin-input";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

const [PIZZERIA, PANONIKA, SONI_HAN] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000010${n}`);
let db: PGlite;
let ids: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  ids = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username, r.id]));
  await db.query("insert into shop_crm (branch_id, person) values ($1, 'Test')", [PIZZERIA]);
  await db.query("insert into shop_notes (branch_id, kind, text, user_id) values ($1, 'call', 'Test', $2)", [PIZZERIA, ids["klopa.admin"]]);
  await db.query("insert into service_requests (branch_id, services, listed, user_id) values ($1, '{menu}', true, $2)", [PIZZERIA, ids["roma.vlasnik"]]);
}, 60_000);
afterAll(() => db.close());

/** Runs one query as this person (or as a visitor), then undoes it. */
async function as(who: string, query: string, values: unknown[] = []) {
  let result = { rows: [] as Record<string, unknown>[], changed: 0 };
  await db.transaction(async (tx) => {
    if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [ids[who]]);
    await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
    const r = await tx.query<Record<string, unknown>>(query, values);
    result = { rows: r.rows, changed: r.affectedRows ?? 0 };
    await tx.rollback();
  });
  return result;
}

const LOOK = "select private.set_shop_look($1, 'tuzla', 'X', '#112233', '#112233') as ok";
const ASK = "insert into service_requests (branch_id, services, listed, user_id, role) values ($1, '{menu}', true, $2, $3)";
const HISTORY = "insert into service_history (branch_id, services_before, listed_before, services, listed, user_id) values ($1, '{menu}', true, '{menu}', false, $2)";
const ANSWER = "update service_requests set status = $1, decided_by = $2, decided_at = now(), reason = $3";
const CITY = "insert into cities (id, name, position) values ('test', 'Test', 99)";
const LOG = "insert into audit_log (user_id, business_id, branch_id, action) select $1, business_id, id, 'test' from branches where id = $2";

describe("only Admin", () => {
  test("reads contacts and notes", async () => {
    for (const table of ["shop_crm", "shop_notes"]) {
      expect((await as("klopa.admin", `select * from ${table}`)).rows).toHaveLength(1);
      expect((await as("roma.vlasnik", `select * from ${table}`)).rows).toEqual([]);
      await expect(as("visitor", `select * from ${table}`)).rejects.toThrow(/permission denied/);
    }
  });
  test("changes the lists", async () => {
    expect((await as("klopa.admin", CITY)).changed).toBe(1);
    await expect(as("roma.vlasnik", CITY)).rejects.toThrow(/row-level security/);
    await expect(as("visitor", CITY)).rejects.toThrow(/permission denied/);
    for (const table of ["cities", "business_types", "food_types"]) {
      expect((await as("klopa.admin", `update ${table} set active = false`)).changed).toBeGreaterThan(0);
      expect((await as("roma.vlasnik", `update ${table} set active = false`)).changed).toBe(0);
      expect((await as("roma.vlasnik", `delete from ${table}`)).changed).toBe(0);
    }
  });
  test("changes the rules, and there is only one row of them", async () => {
    expect((await as("klopa.admin", "update platform_settings set radius_km = 9")).changed).toBe(1);
    expect((await as("roma.vlasnik", "update platform_settings set radius_km = 9")).changed).toBe(0);
    await expect(db.query("insert into platform_settings (id) values (false)")).rejects.toThrow(/check constraint/);
  });
  test("visitors read the public switches and nothing else", async () => {
    expect((await as("visitor", "select english, filters_off from platform_settings")).rows).toEqual([{ english: true, filters_off: [] }]);
    await expect(as("visitor", "select no_show_limit from platform_settings")).rejects.toThrow(/permission denied/);
  });
  test("changes town and look of a shop", async () => {
    expect((await as("klopa.admin", LOOK, [PIZZERIA])).rows).toEqual([{ ok: true }]);
    expect((await as("roma.vlasnik", LOOK, [PIZZERIA])).rows).toEqual([{ ok: false }]);
    await expect(as("visitor", LOOK, [PIZZERIA])).rejects.toThrow(/permission denied/);
  });
  test("writes the history of services", async () => {
    expect((await as("klopa.admin", HISTORY, [PIZZERIA, ids["klopa.admin"]])).changed).toBe(1);
    await expect(as("roma.vlasnik", HISTORY, [PIZZERIA, ids["roma.vlasnik"]])).rejects.toThrow(/row-level security/);
    await expect(as("klopa.admin", HISTORY, [PIZZERIA, ids["roma.vlasnik"]])).rejects.toThrow(/row-level security/); // not in the name of somebody else
    await expect(as("klopa.admin", "delete from service_history")).rejects.toThrow(/permission denied/);
  });
  test("has the own mark for seen notifications", async () => {
    expect((await as("klopa.admin", "insert into admin_seen (user_id) values ($1)", [ids["klopa.admin"]])).changed).toBe(1);
    await expect(as("roma.vlasnik", "insert into admin_seen (user_id) values ($1)", [ids["roma.vlasnik"]])).rejects.toThrow(/row-level security/);
  });
});

describe("request for services", () => {
  test("comes from a manager, only for the own shop, in the own name and with the real role", async () => {
    const ask = (who: string, shop: string, user = who, role = "manager") => as(who, ASK, [shop, ids[user], role]);
    expect((await ask("roma.menadzer", PANONIKA)).changed).toBe(1);
    expect((await ask("roma.vlasnik", PANONIKA, "roma.vlasnik", "owner")).changed).toBe(1);
    for (const wrong of [ask("roma.menadzer", SONI_HAN), ask("roma.menadzer", PANONIKA, "roma.vlasnik"), ask("roma.menadzer", PANONIKA, "roma.menadzer", "owner"), ask("roma.konobar", PANONIKA), ask("roma.konobar", PANONIKA, "roma.konobar", "owner")]) await expect(wrong).rejects.toThrow(/row-level security/);
    await expect(as("roma.vlasnik", "insert into service_requests (branch_id, services, listed, user_id, role, status) values ($1, '{menu}', true, $2, 'owner', 'approved')", [PANONIKA, ids["roma.vlasnik"]])).rejects.toThrow(/permission denied/);
  });
  test("is read by those who may ask and by Admin", async () => {
    for (const [who, n] of [["klopa.admin", 1], ["roma.vlasnik", 1], ["roma.menadzer", 1], ["roma.konobar", 0], ["sonihan.vlasnik", 0]] as const) expect((await as(who, "select * from service_requests")).rows, who).toHaveLength(n);
    await expect(as("visitor", "select * from service_requests")).rejects.toThrow(/permission denied/);
  });
  test("is answered only by Admin, in the own name, and a refusal needs a reason", async () => {
    expect((await as("klopa.admin", ANSWER, ["rejected", ids["klopa.admin"], "Test razlog"])).changed).toBe(1);
    await expect(as("klopa.admin", ANSWER, ["rejected", ids["klopa.admin"], ""])).rejects.toThrow(/service_requests_reason/);
    await expect(as("klopa.admin", ANSWER, ["approved", ids["roma.vlasnik"], ""])).rejects.toThrow(/row-level security/);
    for (const status of ["approved", "rejected"]) await expect(as("roma.vlasnik", ANSWER, [status, ids["roma.vlasnik"], "Test razlog"])).rejects.toThrow(/row-level security/);
    expect((await as("roma.vlasnik", ANSWER, ["replaced", ids["roma.vlasnik"], ""])).changed).toBe(1);
    expect((await as("sonihan.vlasnik", ANSWER, ["replaced", ids["sonihan.vlasnik"], ""])).changed).toBe(0);
  });
  test("is never deleted, and an answered one never changes", async () => {
    for (const who of ["klopa.admin", "roma.vlasnik"]) await expect(as(who, "delete from service_requests")).rejects.toThrow(/permission denied/);
    await db.query(ANSWER, ["rejected", ids["klopa.admin"], "Test razlog"]);
    for (const who of ["klopa.admin", "roma.vlasnik"]) expect((await as(who, ANSWER, ["replaced", ids[who], ""])).changed).toBe(0);
  });
});

describe("activity", () => {
  test("nobody writes a line for a shop they cannot see", async () => {
    expect((await as("roma.vlasnik", LOG, [ids["roma.vlasnik"], PIZZERIA])).changed).toBe(1);
    await expect(as("roma.vlasnik", "insert into audit_log (user_id, business_id, branch_id, action) values ($1, (select business_id from memberships where user_id = $1 limit 1), $2, 'test')", [ids["roma.vlasnik"], SONI_HAN])).rejects.toThrow(/row-level security|foreign key/);
  });
});

test("the link of a shop in a hidden town still opens, but an unused hidden town is invisible", async () => {
  await db.exec("update cities set active = false");
  const { rows } = await as("visitor", "select c.id, (select count(*)::int from branches b where b.city_id = c.id) as n from cities c");
  const used = (await db.query("select distinct city_id from branches where status = 'active'")).rows;
  await db.exec("update cities set active = true");
  expect(rows).toHaveLength(used.length);
  expect(rows.every((r) => Number(r.n) > 0)).toBe(true);
});

describe("input of the Admin pages", () => {
  test("a new key has only simple letters and is never taken", () => {
    expect(newKey("Juice Bars", [])).toBe("juice_bars");
    expect(newKey("Đačka užina", [])).toBe("dacka_uzina");
    expect(newKey("Grad", ["grad", "grad_2"])).toBe("grad_3");
    expect(newKey("!!!", [])).toBe("entry");
  });
  test("the state of services does not depend on the order", () => {
    expect(servicesState(["reservations", "menu"], true, null)).toBe(servicesState(["menu", "reservations"], true, null));
    expect(servicesState(["menu"], true, null)).not.toBe(servicesState(["menu"], true, new Date(5)));
  });
  test("services are published only when the owner agreed", () => {
    const p = { branch: PIZZERIA, services: ["menu"], state: "menu|true|" };
    expect(servicesPublished.safeParse(p).success).toBe(false);
    expect(servicesPublished.safeParse({ ...p, agreed: "on" }).success).toBe(true);
    expect(servicesPublished.safeParse({ ...p, agreed: "on", services: [] }).success).toBe(false);
  });
  test("billing details may be empty, but not wrong", () => {
    const d = { branch: PIZZERIA, name: "Test", address: "Ulica 1", phone: "035 000 001", description_bs: "", description_en: "", city: "tuzla", types: ["pizzeria"], logo: "ab", color: "#AABBCC", cover_color: "#112233", person: "", email: "", firm: "", bill_address: "", jib: "", vat_no: "" };
    expect(companyData.parse(d)).toMatchObject({ logo: "AB", color: "#aabbcc" });
    expect(companyData.parse({ ...d, jib: "4200 000 000 000" }).jib).toBe("4200000000000");
    for (const wrong of [{ jib: "123" }, { vat_no: "abc" }, { email: "nije" }, { types: [] }, { logo: "" }, { color: "red" }]) expect(companyData.safeParse({ ...d, ...wrong }).success, JSON.stringify(wrong)).toBe(false);
  });
  test("notes, rules and entries have limits", () => {
    expect(note.safeParse({ branch: PIZZERIA, kind: "call", text: " a " }).success).toBe(false);
    expect(platformRules.safeParse({ radius_km: "0", late_minutes: "20", no_show_limit: "3" }).success).toBe(false);
    expect(platformRules.parse({ radius_km: "12", late_minutes: "20", no_show_limit: "3" }).radius_km).toBe(12);
    expect(listItem.safeParse({ kind: "cities", name: "X" }).success).toBe(false);
  });
});
