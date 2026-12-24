import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { application, newShop } from "@/core/shop";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

const browser = vi.hoisted(() => ({ address: "1.1.1.1" }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": browser.address }), cookies: async () => ({ getAll: () => [] }) }));

const { countApplications, deleteApplication, getApplication, listApplications, mayApply, rejectApplication, sendApplication, suggestPassword } = await import("@/server/applications");
const { createShop } = await import("@/server/manage-shops");
const { NotAllowed } = await import("@/server/accounts");

let db: PGlite, admin: string, owner: string;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  const id = async (name: string) => (await db.query<{ id: string }>("select id from users where username = $1", [name])).rows[0].id;
  [admin, owner] = [await id("klopa.admin"), await id("roma.vlasnik")];
}, 60_000);

const FORM = { name: "Kafe Proba", owner: "Test Osoba", company: "", phone: "061 000 111", address: "Testna 1", city: "tuzla", description: "Kafa", types: ["cafe"], services: ["menu"], listed: "on" };
const send = (change: Record<string, unknown> = {}) => sendApplication(application.parse({ ...FORM, ...change }));
const newest = async (name: string) => (await listApplications(admin)).open.find((a) => a.name === name)!;
const shopFrom = (id: string, username: string) => newShop.parse({
  ...FORM, description_bs: "", description_en: "", business: "", company: "Test Proba", username, password: "duga-lozinka-1", application: id,
});

describe("the form", () => {
  test("arrives once, also after a double tap, and only Admin sees it", async () => {
    await send();
    await send({ name: "KAFE proba" });
    expect(await countApplications(admin)).toBe(1);
    expect((await listApplications(owner)).open).toEqual([]);
    expect(await getApplication(owner, (await newest("Kafe Proba")).id)).toBeNull();
  });
  test("a program that fills the hidden field is ignored", async () => {
    await send({ name: "Spam", website: "http://x" });
    expect(await newest("Spam")).toBeUndefined();
  });
  test("a town or type that does not exist is refused", async () => {
    await expect(send({ city: "pariz" })).rejects.toThrow(NotAllowed);
    await expect(send({ types: ["kasino"] })).rejects.toThrow(NotAllowed);
  });
  test.each([{ name: "x" }, { phone: "abc" }, { types: [] }, { services: ["hotel"] }, { description: "x".repeat(301) }])("wrong input %o", (change) =>
    expect(application.safeParse({ ...FORM, ...change }).success).toBe(false));
  test("one address cannot send it without end", async () => {
    browser.address = "9.9.9.9";
    for (let i = 0; i < 10; i++) expect(await mayApply()).toBe(true);
    expect(await mayApply()).toBe(false);
    browser.address = "8.8.8.8";
    expect(await mayApply()).toBe(true);
  });
});

describe("the decision", () => {
  test("accepting makes a waiting shop with its owner, only once", async () => {
    const { id } = await newest("Kafe Proba");
    expect((await getApplication(admin, id))?.username).toBe("kafe-proba.vlasnik");
    const slug = await createShop(admin, shopFrom(id, "proba.vlasnik"));
    expect((await db.query("select status from branches where slug = $1", [slug])).rows).toEqual([{ status: "pending" }]);
    expect((await listApplications(admin)).decided[0]).toMatchObject({ status: "accepted", slug });
    await expect(createShop(admin, shopFrom(id, "drugi.vlasnik"))).rejects.toThrow(NotAllowed);
    expect((await db.query("select 1 from users where username = 'drugi.vlasnik'")).rows).toEqual([]);
  });
  test("an owner of a shop cannot decide or delete", async () => {
    await send({ name: "Drugi objekat" });
    const { id } = await newest("Drugi objekat");
    await expect(rejectApplication(owner, { id, reason_text: "Test razlog" })).rejects.toThrow(NotAllowed);
    await expect(deleteApplication(owner, { id })).rejects.toThrow(NotAllowed);
    await expect(createShop(owner, shopFrom(id, "treci.vlasnik"))).rejects.toThrow();
  });
  test("a new one must be decided before its data can be deleted", async () => {
    const { id } = await newest("Drugi objekat");
    await expect(deleteApplication(admin, { id })).rejects.toThrow(NotAllowed);
    await rejectApplication(admin, { id, reason_text: "Test razlog" });
    await expect(rejectApplication(admin, { id, reason_text: "Test razlog" })).rejects.toThrow(NotAllowed);
    expect((await listApplications(admin)).decided.find((a) => a.id === id)).toMatchObject({ reason: "Test razlog", by: expect.stringMatching(/./) });
    await deleteApplication(admin, { id });
    const left = (await listApplications(admin)).decided.find((a) => a.id === id)!;
    expect(left).toMatchObject({ status: "rejected", city: "Tuzla", by: expect.stringMatching(/./), name: "", owner: "", company: "", phone: "", address: "", description: "", reason: "" });
    expect([left.decided_at, left.cleared_at]).toEqual([expect.any(Date), expect.any(Date)]);
    await expect(deleteApplication(admin, { id })).rejects.toThrow(NotAllowed); // only once
  });
  test("visitors cannot read or write applications", async () => {
    for (const query of ["select 1 from applications", "insert into applications (name) values ('x')", "delete from applications"])
      await expect(db.transaction(async (tx) => { await tx.exec("set local role anon"); await tx.query(query); })).rejects.toThrow(/permission denied/);
  });
  test("the suggested password is long enough and different each time", () => {
    expect(suggestPassword()).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(suggestPassword()).not.toBe(suggestPassword());
  });
});
