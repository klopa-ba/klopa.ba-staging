import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { contactNew, contactStep, fitsContact, mayStep } from "@/core/contacts";
import { localTime } from "@/core/hours";
import { migrate, seed } from "../scripts/local-db";
import { addAdmin, seedAccounts } from "../scripts/seed-accounts";

/* Contacts of a shop with Klopa: who, what, every step and how it ended, with the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const api = await import("@/server/contacts"), shops = await import("@/server/admin-shops"), { NotAllowed, Refused } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", HAN = "00000000-0000-4000-8000-000000000103", LAST = "20270112090000_contacts.sql";
let db: PGlite, empty: Blob, me: Record<string, string>;
const people = async () => Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
const use = () => { (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) }); };
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db); await seed(db); await seedAccounts(db); await addAdmin(db, "drugi.admin", "Drugi Admin", "samo-za-ovaj-test-1");
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => { db = await PGlite.create({ loadDataDir: empty }); use(); me = await people(); }, 30_000);

const admin = () => me["klopa.admin"], second = () => me["drugi.admin"], owner = () => me["roma.vlasnik"];
const form = (more: Record<string, string> = {}) => ({ branch: ROMA, who: "other", name: "Test Osoba", kind: "call", text: "Ne radi QR kod na stolu 4.", state: "open", ...more });
const add = (more: Record<string, string> = {}, who = admin()) => api.addContact(who, contactNew.parse(form(more)));
const list = async (branch = ROMA) => (await api.readContacts(admin(), branch)).list, first = async () => (await list())[0];
const step = async (name: string, text: string, who = admin()) => api.stepContact(who, contactStep.parse({ branch: ROMA, id: (await first()).id, step: name, text }));
const as = (who: string, query: string) => db.transaction(async (tx) => { await tx.exec(`select set_config('app.user_id', '${who}', true); set local role app_member`); return tx.query(query); });

describe("a new contact", () => {
  test("keeps the person with the role, and does not present a typed name as an account", async () => {
    await add({ who: me["roma.menadzer"], name: "", taken: "on", contactNext: "Provjeriti štampu" });
    const c = await first();
    expect(c).toMatchObject({ who: "Adnan Test", role: "manager", known: true, state: "open", mine: true, next: "Provjeriti štampu", doneAt: null });
    expect(c.steps.map((s) => s.step)).toEqual(["take", "next"]);
    await add();
    expect((await list()).find((x) => !x.known)).toMatchObject({ who: "Test Osoba", role: null, takenBy: null, steps: [] });
  });
  test("offers every owner, manager and worker of this shop, and nobody else", async () => {
    const { people: here } = await api.readContacts(admin(), ROMA);
    expect(here[0].role).toBe("owner");
    expect(here.map((p) => p.id)).toEqual(expect.arrayContaining([owner(), me["roma.menadzer"], me["roma.konobar"]]));
    expect(here.map((p) => p.id)).not.toContain(me["sonihan.vlasnik"]);
    await expect(add({ who: me["sonihan.vlasnik"] })).rejects.toThrow(NotAllowed);
  });
  test("solved at once has an outcome and the person who solved it", async () => {
    await add({ state: "done", contactOutcome: "Objašnjeno telefonom.", taken: "on" });
    expect(await first()).toMatchObject({ state: "done", outcome: "Objašnjeno telefonom.", doneBy: (await first()).writtenBy, takenBy: null });
  });
  test("reads the time in Sarajevo and refuses what is missing", () => {
    expect(contactNew.parse(form({ day: "2026-07-01", contactTime: "10:00" })).at.toISOString()).toBe("2026-07-01T08:00:00.000Z");
    expect(Math.abs(contactNew.parse(form()).at.getTime() - Date.now())).toBeLessThan(5000);
    const wrong = (more: Record<string, string>) => contactNew.safeParse(form(more)).error?.issues[0].path[0];
    expect([wrong({ who: "" }), wrong({ name: "A" }), wrong({ text: "a" }), wrong({ day: "2026-07-01" }), wrong({ state: "done" }), wrong({ contactNext: "a" })]).toEqual(["who", "name", "text", "contactTime", "contactOutcome", "contactNext"]);
    expect(wrong({ day: localTime(new Date(Date.now() + 2 * 86_400_000)).day, contactTime: "10:00" })).toBe("contactDay");
  });
});

describe("the steps", () => {
  test("another Admin takes over and solves it, and everything stays with name and time", async () => {
    await add({ taken: "on" });
    await api.takeContact(second(), { branch: ROMA, id: (await first()).id }); await api.takeContact(second(), { branch: ROMA, id: (await first()).id });
    await step("next", "Nova štampa", second()); await step("note", "Vlasnica je zvala opet."); await step("done", "Poslan novi kod.");
    const c = await first();
    expect(c).toMatchObject({ state: "done", takenBy: "Drugi Admin", doneBy: "Admin Test", outcome: "Poslan novi kod.", next: "" });
    expect(c.steps.map((s) => [s.step, s.by])).toEqual([["take", "Admin Test"], ["take", "Drugi Admin"], ["next", "Drugi Admin"], ["note", "Admin Test"], ["done", "Admin Test"]]);
  });
  test("opened again keeps the earlier outcome among the steps", async () => {
    await add(); await step("done", "Riješeno prvi put."); await step("reopen", "Zvali su ponovo.");
    expect(await first()).toMatchObject({ state: "open", outcome: "", doneBy: null, doneAt: null });
    expect((await first()).steps.map((s) => s.text)).toEqual(["Riješeno prvi put.", "Zvali su ponovo."]);
  });
  test("a wrong entry stays, marked with the reason", async () => {
    await add(); const { id } = await first();
    await step("wrong", "Upisano kod pogrešnog objekta.");
    expect(await first()).toMatchObject({ id, state: "wrong", text: "Ne radi QR kod na stolu 4." });
    await expect(shops.deleteNote(admin(), { branch: ROMA, id })).rejects.toThrow(NotAllowed);
    expect(await list()).toHaveLength(1);
  });
  test("a step that no longer fits is refused, also for another shop", async () => {
    await add(); const { id } = await first();
    await step("done", "Gotovo je.");
    await expect(step("done", "Još jednom.")).rejects.toThrow(Refused);
    await expect(api.takeContact(second(), { branch: ROMA, id })).rejects.toThrow(Refused);
    await expect(api.takeContact(second(), { branch: HAN, id })).rejects.toThrow(NotAllowed);
    expect((await first()).steps).toHaveLength(1);
    expect([mayStep("wrong", "note"), mayStep("open", "reopen"), mayStep(null, "reopen"), mayStep(null, "done")]).toEqual([false, false, true, false]);
  });
});

test("open ones come first and can be found later", async () => {
  await add({ text: "Pitanje o računu", state: "done", contactOutcome: "Poslano e-mailom." }); await add({ day: "2026-01-05", contactTime: "09:00" });
  const all = await list();
  expect(all.map((c) => c.state)).toEqual(["open", "done"]);
  const find = (view: "all" | "open" | "done", q = "") => all.filter((c) => fitsContact(c, view, q)).length;
  expect([find("all"), find("open"), find("done"), find("all", "RACUNU"), find("all", "e-mailom"), find("open", "racunu"), find("all", "test osoba")]).toEqual([2, 1, 1, 1, 1, 0, 2]);
  expect(await api.openContacts(admin())).toMatchObject([{ slug: "pizzeria-roma", who: "Test Osoba" }]);
  expect(await api.openContacts(admin(), HAN)).toEqual([]);
});

test("plain notes stay as they were, and can be deleted", async () => {
  await shops.addNote(admin(), { branch: ROMA, text: "Obična bilješka" });
  const notes = async () => (await shops.shopHistory(admin(), ROMA)).filter((h) => h.what === "note");
  expect([await notes(), await list()]).toMatchObject([[{ text: "Obična bilješka" }], []]);
  await shops.deleteNote(admin(), { branch: ROMA, id: (await notes())[0].id });
  expect(await notes()).toEqual([]);
});

test("only Klopa reads and writes contacts, and nobody rewrites the history", async () => {
  await add({ taken: "on" }); const { id } = await first();
  for (const who of [owner(), me["roma.menadzer"], me["roma.konobar"]]) {
    await expect(api.readContacts(who, ROMA)).rejects.toThrow(NotAllowed); await expect(api.openContacts(who, ROMA)).rejects.toThrow(NotAllowed);
    await expect(add({}, who)).rejects.toThrow(NotAllowed); await expect(api.takeContact(who, { branch: ROMA, id })).rejects.toThrow(NotAllowed);
    expect([(await as(who, "select id from shop_note_steps")).rows, (await as(who, "update shop_notes set state = 'wrong'")).affectedRows]).toEqual([[], 0]);
    await expect(as(who, `insert into shop_note_steps (note_id, user_id, step) values ('${id}', '${who}', 'take')`)).rejects.toThrow(/row-level security/);
  }
  await expect(db.transaction(async (tx) => { await tx.exec("set local role anon"); await tx.query("select * from shop_note_steps"); })).rejects.toThrow(/permission denied/);
  for (const query of ["update shop_note_steps set text = 'x'", "delete from shop_note_steps", "update shop_notes set text = 'drugo'", "update shop_notes set person_name = 'Drugo Ime'"]) await expect(as(admin(), query)).rejects.toThrow(/permission denied/);
  await expect(as(admin(), `insert into shop_note_steps (note_id, user_id, step) values ('${id}', '${second()}', 'take')`)).rejects.toThrow(/row-level security/);
  expect((await as(admin(), "delete from shop_notes")).affectedRows).toBe(0);
});

test("older calls stay, without invented data, and can be continued", async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("supabase/local/roles.sql", "utf8"));
  const files = readdirSync("supabase/migrations").sort(), after = files.indexOf(LAST), run = async (names: string[]) => { for (const f of names) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8")); };
  await run(files.slice(0, after)); await seed(db); await seedAccounts(db); me = await people();
  await db.query("insert into shop_notes (branch_id, kind, text, user_id) values ($1, 'call', 'Zvali zbog menija', $2), ($1, 'note', 'Bilješka', $2)", [ROMA, admin()]);
  await run(files.slice(after)); use();
  expect(await list()).toMatchObject([{ text: "Zvali zbog menija", state: null, who: "", role: null, known: false, contactAt: null, takenBy: null, writtenBy: "Admin Test", steps: [] }]);
  expect((await shops.shopHistory(admin(), ROMA)).filter((h) => h.what === "note")).toHaveLength(1);
  await step("reopen", "Zvali su ponovo.");
  expect(await first()).toMatchObject({ state: "open", who: "", contactAt: null });
}, 60_000);
