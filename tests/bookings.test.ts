import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { guestBooking, staffBooking, type Saved } from "@/core/bookings";
import { planRequest, type PlanRequest } from "@/core/floor";
import { dayPlus, localTime, moment } from "@/core/hours";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* The real server code with a small database. Time stands still at 12:10 on a day when Pizzeria Roma is open. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => jar.set(name, value) }) }));
const server = await import("@/server/bookings"), { cancelMine, guestBox, myReservations, readForGuest, remember, reserve } = await import("@/server/guest-bookings"), { answerPlan } = await import("@/server/floor");
const { countReported, decideCustomer, readCustomers } = await import("@/server/customers"), { NotAllowed, Refused } = await import("@/server/accounts");

const branch = "00000000-0000-4000-8000-000000000101", slug = "pizzeria-roma", TODAY = localTime(new Date()).day, NEXT = dayPlus(TODAY, 5), H = 60;
const at = (minutes: number, day = NEXT) => moment(day, minutes);
let db: PGlite, empty: Blob, me: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  // Only the tables stay. Every test makes its own reservations. The shop is open every day from 10 to 23.
  await db.exec(`delete from bookings; delete from closed_days; delete from opening_hours where branch_id = '${branch}';
    insert into opening_hours (branch_id, weekday, opens, closes) select '${branch}', d, '10:00', '23:00' from generate_series(0, 6) d`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: moment(TODAY, 12 * H + 10) });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
}, 30_000);

let phones = 0;
const guest = (change: Record<string, unknown> = {}) => reserve(guestBooking.parse({ slug, at: at(19 * H), guests: 2, name: "Test Gost", phone: `061 ${100_000 + ++phones}`, tables: [], ...change }));
const byStaff = (change: Record<string, unknown> = {}, who = "konobar") => server.addByStaff(me[who], staffBooking.parse({ branch, at: at(19 * H), guests: 2, name: "Test Poziv", phone: `062 ${100_000 + ++phones}`, tables: ["t1"], ...change }));
const refused = (key: TextKey) => new Refused(key);
const all = async () => (await server.readReservations(me.vlasnik, branch)).bookings;
const one = async (id?: string) => { const list = await all(); return (id ? list.find((b) => b.id === id) : list.at(-1))!; };
const row = async (status: Saved, minutes: number, day = TODAY, tables = ["t1"], more: Record<string, unknown> = {}) => {
  const id = crypto.randomUUID(), v = { seated_at: null, phone: "", phone_key: "", ...more };
  await db.query("insert into bookings (id, branch_id, at, duration, guests, name, status, source, seated_at, phone, phone_key) values ($1, $2, $3, 120, 2, 'Test', $4, 'staff', $5, $6, $7)", [id, branch, new Date(at(minutes, day)), status, v.seated_at, v.phone, v.phone_key]);
  for (const t of tables) await db.query("insert into booking_tables (booking_id, branch_id, table_id) values ($1, $2, $3)", [id, branch, t]);
  return id;
};
const rules = (values: string) => db.exec(`update booking_rules set ${values} where branch_id = '${branch}'`);

describe("a guest reserves without an account", () => {
  test("the shop answers first, and the guest gets the smallest table", async () => {
    expect((await guest()).status).toBe("pending");
    expect(await one()).toMatchObject({ shown: "pending", source: "guest", tableIds: ["t1"], phoneKey: expect.stringMatching(/^061/) });
  });
  test("automatic confirmation only for one table that the guest did not choose", async () => {
    await rules("auto = true");
    expect((await guest()).status).toBe("confirmed");
    expect((await guest({ tables: ["t6"], guests: 4 })).status).toBe("pending");
    expect((await guest({ area: "Bašta" })).status).toBe("pending");
    expect((await one()).tableIds).toEqual(["t23"]);
  });
  test("two guests cannot take the same table", async () => {
    await guest({ tables: ["t1"] });
    await expect(guest({ tables: ["t1"], at: at(20 * H) })).rejects.toEqual(refused("book.fitTables"));
    await guest({ tables: ["t1"], at: at(21 * H) });
  });
  test("when all tables are taken, the next guest is refused", async () => {
    await db.exec(`update shop_tables set reservable = (id in ('t1', 't2')) where branch_id = '${branch}'`);
    await guest(); await guest();
    await expect(guest()).rejects.toEqual(refused("book.taken"));
    expect(new Set((await all()).flatMap((b) => b.tableIds)).size).toBe(2);
  });
  test("one reservation for one number a day, however it is written", async () => {
    await guest({ phone: "061 555 444" });
    await expect(guest({ phone: "+387 61 555 444", at: at(12 * H) })).rejects.toEqual(refused("book.already"));
    await guest({ phone: "061 555 444", at: at(19 * H, dayPlus(NEXT, 1)) });
  });
  test("not when paused, closed, blocked, too soon, too late or for too many", async () => {
    await expect(guest({ at: at(13 * H, TODAY) })).rejects.toEqual(refused("book.taken"));
    await expect(guest({ at: at(12 * H, dayPlus(TODAY, 30)) })).rejects.toEqual(refused("book.taken"));
    await expect(guest({ at: at(21 * H + 30) })).rejects.toEqual(refused("book.taken"));
    await expect(guest({ guests: 9 })).rejects.toEqual(refused("book.badGuests"));
    await expect(guest({ slug: "nothing" })).rejects.toEqual(refused("book.off"));
    await server.blockTime(me.vlasnik, { branch, from: `${NEXT}T18:00`, until: `${NEXT}T20:00` });
    await expect(guest()).rejects.toEqual(refused("book.taken"));
    await server.pauseService(me.vlasnik, { branch, service: "reservations", on: false });
    await expect(guest({ at: at(20 * H) })).rejects.toEqual(refused("book.off"));
    expect((await guestBox(slug)).paused).toBe(true);
    await server.pauseService(me.vlasnik, { branch, service: "reservations", on: true });
    await guest({ at: at(20 * H) });
  });
  test("a program that fills in the hidden field gets an answer, but nothing is saved", async () => {
    await guest({ website: "spam" });
    expect(await all()).toEqual([]);
  });
  test("the form never tells who reserved", async () => {
    await guest({ name: "Tajno Ime", phone: "061 987 654" });
    jar.clear();
    const data = JSON.stringify(await readForGuest(slug, "bs"));
    expect(data).toContain('"busy":[{');
    expect(data).not.toMatch(/Tajno|061987654|987 654|"id":"[0-9a-f]{8}-/);
  });
});

describe("the guest changes or cancels it", () => {
  test("only the device with the private link sees it", async () => {
    await guest();
    const secret = jar.get("bookings")!, [mine] = await myReservations();
    expect(mine).toMatchObject({ ahead: true, secret, tables: ["1"], shop: { slug } });
    jar.clear();
    expect(await myReservations()).toEqual([]);
    expect(await readForGuest(slug, "bs", mine.id)).toBeNull();
    await expect(cancelMine({ id: mine.id })).rejects.toEqual(refused("book.changed"));
    await expect(guest({ id: mine.id })).rejects.toEqual(refused("book.changed"));
    await remember(secret);
    await cancelMine({ id: mine.id });
    expect((await one()).shown).toBe("cancelled");
    await expect(cancelMine({ id: mine.id })).rejects.toEqual(refused("book.changed"));
  });
  test("the database keeps no readable link", async () => {
    await guest();
    expect((await db.query<{ secret_hash: string }>("select secret_hash from bookings")).rows[0].secret_hash).not.toContain(jar.get("bookings"));
  });
  test("a new time needs a new answer, a new note does not", async () => {
    await guest({ phone: "061 111 000" });
    const { id } = await one();
    await server.chooseTables(me.konobar, { branch, id, tables: ["t2"], confirm: true });
    expect((await guest({ id, phone: "061 111 000", note: "Stolica" })).status).toBe("confirmed");
    expect(await one()).toMatchObject({ note: "Stolica", tableIds: ["t2"] });
    expect((await guest({ id, phone: "061 111 000", at: at(20 * H) })).status).toBe("pending");
    expect((await all()).length).toBe(1);
  });
});

describe("the shop answers", () => {
  test("staff add a caller, and the same rules count for tables", async () => {
    await byStaff();
    expect(await one()).toMatchObject({ shown: "confirmed", source: "staff" });
    await expect(byStaff()).rejects.toEqual(refused("book.fitTables"));
    await expect(byStaff({ tables: ["t2"], guests: 3 })).rejects.toEqual(refused("book.fitTables"));
    await byStaff({ tables: ["t2", "t3"], guests: 4 });
  });
  test("decline and cancel, each only once", async () => {
    const [asked, sure] = [await row("pending", 18 * H), await row("confirmed", 18 * H, TODAY, ["t2"])];
    for (const id of [asked, sure]) await server.refuseBooking(me.konobar, { branch, id, reason: "full" });
    expect([(await one(asked)).shown, (await one(sure)).shown, (await one(sure)).reason]).toEqual(["declined", "cancelled", "full"]);
    await expect(server.refuseBooking(me.konobar, { branch, id: asked, reason: "full" })).rejects.toEqual(refused("book.changed"));
  });
  test("arrived an hour before at the earliest, did not come only after the start", async () => {
    const step = (id: string, s: "seat" | "finish" | "noshow") => server.visitStep(me.konobar, { branch, id, step: s });
    const [soon, later, late] = [await row("confirmed", 13 * H), await row("confirmed", 14 * H, TODAY, ["t2"]), await row("confirmed", 12 * H, TODAY, ["t3"])];
    await step(soon, "seat");
    expect((await one(soon)).seatedAt).toBe(Date.now());
    await step(soon, "finish");
    expect((await one(soon)).shown).toBe("done");
    await expect(step(later, "seat")).rejects.toEqual(refused("book.changed"));
    await expect(step(later, "noshow")).rejects.toEqual(refused("book.changed"));
    await step(late, "noshow");
    expect((await one(late)).shown).toBe("noshow");
  });
  test("a time with reservations cannot be blocked, and a free one can be freed again", async () => {
    await row("confirmed", 18 * H, NEXT);
    const block = (from: string, until: string) => server.blockTime(me.menadzer, { branch, from: `${NEXT}T${from}`, until: `${NEXT}T${until}` });
    await expect(block("19:00", "21:00")).rejects.toEqual(refused("book.blockBusy"));
    await expect(block("21:00", "20:00")).rejects.toEqual(refused("book.badBlock"));
    await block("20:00", "21:00");
    const { blocks } = await server.readReservations(me.vlasnik, branch);
    expect(blocks).toHaveLength(1);
    await server.freeTime(me.menadzer, { branch, id: blocks[0].id });
    expect((await server.readReservations(me.vlasnik, branch)).blocks).toEqual([]);
  });
  test("the activity says when, but never who", async () => {
    await byStaff({ name: "Tajno Ime" });
    const log = JSON.stringify((await db.query("select action, details from audit_log")).rows);
    expect(log).toContain("booking_added");
    expect(log).not.toContain("Tajno");
  });
});

describe("who may do what", () => {
  test("the kitchen, drivers and other shops see and change nothing", async () => {
    await row("pending", 18 * H);
    const { id } = await one();
    for (const who of ["kuhinja", "sonihan.vlasnik", "sonihan.vozac", "panonika.tablet"]) {
      await expect(server.addByStaff(me[who], staffBooking.parse({ branch, at: at(19 * H), guests: 2, name: "Ne", phone: "061 000 000", tables: ["t1"] }))).rejects.toBeInstanceOf(NotAllowed);
      await expect(server.refuseBooking(me[who], { branch, id, reason: "full" })).rejects.toBeInstanceOf(NotAllowed);
      expect(await server.bookingsAhead(me[who])).toEqual([]);
    }
    expect((await server.readReservations(me.kuhinja, branch)).bookings).toEqual([]);
  });
  test("a waiter works with guests, but does not change rules, tables, blocks or numbers", async () => {
    const DENIED = expect.objectContaining({ code: "42501" }), who = me.konobar;
    await expect(server.saveApproval(who, { branch, auto: true })).rejects.toBeTruthy();
    await expect(server.blockPhone(who, { branch, phone: "061 111 111", name: "", blockNote: "", report: false })).rejects.toEqual(DENIED);
    await expect(server.pauseService(who, { branch, service: "reservations", on: false })).rejects.toBeInstanceOf(NotAllowed);
    await expect(server.blockTime(who, { branch, from: `${NEXT}T18:00`, until: `${NEXT}T20:00` })).rejects.toEqual(DENIED);
    const { open } = await answerPlan(who, branch, "bs", { type: "open" });
    await expect(answerPlan(who, branch, "bs", { type: "layout", floors: open!.floors, revision: open!.revision })).rejects.toBeInstanceOf(NotAllowed);
    expect((await db.query("select 1 from booking_rules where auto")).rows.length).toBe(1); // only Kod Nane, as before
  });
  test("visitors read none of the new tables", async () => {
    for (const table of ["bookings", "booking_tables", "booking_rules", "booking_blocks", "phone_blocks", "shop_tables", "floor_plans"])
      await expect(db.transaction(async (tx) => { await tx.exec("set local role anon"); await tx.query(`select 1 from ${table}`); })).rejects.toThrow(/permission denied/);
  });
});

describe("blocked numbers", () => {
  const block = (report: boolean, phone = "061 777 888") => server.blockPhone(me.vlasnik, { branch, phone, name: "Test", blockNote: "Tri puta nije došao", report });
  test("a shop blocks a number only for itself", async () => {
    await block(false);
    await expect(guest({ phone: "+387 61 777 888" })).rejects.toEqual(refused("book.blocked"));
    await db.exec("delete from opening_hours; insert into opening_hours select id, d, '10:00', '23:00' from branches, generate_series(0, 6) d");
    await guest({ slug: "kod-nane", phone: "061 777 888" });
    const [p] = (await server.readReservations(me.vlasnik, branch)).phones;
    await server.unblockPhone(me.vlasnik, { branch, id: p.id });
    await guest({ phone: "061 777 888" });
  });
  test("Klopa sees the report and decides for all shops", async () => {
    const admin = me["klopa.admin"], key = "061777888", person = async () => (await readCustomers(admin)).list.find((c) => c.key === key)!;
    await block(true);
    expect(await countReported(admin)).toBe(1);
    expect(await person()).toMatchObject({ reported: true, blocked: false, inShops: [{ shop: "Pizzeria Roma", note: "Tri puta nije došao" }] });
    await decideCustomer(admin, { key, name: "Test", decision: "block" });
    await db.exec("delete from opening_hours; insert into opening_hours select id, d, '10:00', '23:00' from branches, generate_series(0, 6) d");
    await expect(guest({ slug: "kod-nane", phone: "061 777 888" })).rejects.toEqual(refused("book.blocked"));
    expect(await person()).toMatchObject({ reported: false, blocked: true });
    await decideCustomer(admin, { key, name: "", decision: "unblock" });
    expect(await person()).toMatchObject({ blocked: false });
    await expect(decideCustomer(me.vlasnik, { key, name: "", decision: "block" })).rejects.toBeTruthy();
  });
  test("missed visits are counted, but only orders make a customer risky", async () => {
    for (let i = 1; i <= 3; i++) await row("noshow", 12 * H, dayPlus(TODAY, -i), ["t1"], { phone: "061 222 333", phone_key: "061222333" });
    const { list } = await readCustomers(me["klopa.admin"]);
    expect(list.find((c) => c.key === "061222333")).toMatchObject({ missed: 3, bookings: 3, risky: false });
  });
});

describe("floor plan and calendar", () => {
  const ask = (r: unknown, who = "konobar") => answerPlan(me[who], branch, "bs", planRequest.parse(r) as PlanRequest);
  const shown = async (id: string, day = TODAY) => (await ask({ type: "day", date: day })).day!.reservations.find((r) => r.id === id)!;
  test("guests without a reservation sit until the next one", async () => {
    await row("confirmed", 13 * H + 30);
    const { day } = await ask({ type: "walkin", date: TODAY, table: "t1", guests: 2 });
    expect(day!.reservations.find((r) => r.status === "seated")).toMatchObject({ start: 12 * H + 10, duration: 80, name: "Gosti bez rezervacije" });
    await expect(ask({ type: "walkin", date: TODAY, table: "t1", guests: 1 })).rejects.toEqual(refused("book.conflict"));
  });
  test("moving in the calendar, but not onto somebody else and not from an old picture", async () => {
    const id = await row("confirmed", 18 * H), other = await row("confirmed", 18 * H, TODAY, ["t2"]), before = await shown(id);
    const move = (start: number, tableIds: string[]) => ask({ type: "reschedule", date: TODAY, id, expected: before, start, duration: 120, tableIds });
    await expect(move(19 * H, ["t2"])).rejects.toEqual(refused("book.fitTables"));
    await move(20 * H, ["t2"]);
    expect(await shown(id)).toMatchObject({ start: 20 * H, tableIds: ["t2"] });
    await expect(move(15 * H, ["t1"])).rejects.toEqual(refused("book.changed"));
    expect(await shown(other)).toMatchObject({ start: 18 * H });
  });
  test("guests who sit go to another table", async () => {
    const id = await row("seated", 12 * H, TODAY, ["t1"], { seated_at: new Date(at(12 * H, TODAY)) });
    await ask({ type: "move", date: TODAY, id, expected: await shown(id), tableIds: ["t6"] });
    expect((await shown(id)).tableIds).toEqual(["t6"]);
  });
  test("the window makes, changes and cancels a reservation", async () => {
    const draft = { id: "new", tableIds: ["t6"], name: "Prozor", phone: "", note: "", guests: 4, date: NEXT, start: 18 * H + 15, duration: 90, status: "booked" };
    const { day } = await ask({ type: "save", date: TODAY, reservation: draft, expected: null }), made = day!.reservations[0];
    expect(made).toMatchObject({ name: "Prozor", start: 18 * H + 15, duration: 90, date: NEXT });
    await ask({ type: "save", date: NEXT, reservation: { ...made, guests: 3, note: "Rođendan" }, expected: made });
    expect(await shown(made.id, NEXT)).toMatchObject({ guests: 3, note: "Rođendan" });
    await expect(ask({ type: "save", date: NEXT, reservation: { ...made, guests: 2 }, expected: made })).rejects.toEqual(refused("book.changed"));
    await expect(ask({ type: "save", date: NEXT, reservation: { ...draft, tableIds: ["t7"], name: "x" }, expected: null })).rejects.toEqual(refused("error.name"));
    await ask({ type: "cancel", date: NEXT, id: made.id });
    expect((await one(made.id)).shown).toBe("cancelled");
  });
  test("a table with a reservation stays, and nobody overwrites the plan of somebody else", async () => {
    await row("confirmed", 18 * H, NEXT);
    const { floors, revision } = (await ask({ type: "open" }, "menadzer")).open!, without = (id: string) => floors.map((f) => ({ ...f, tables: f.tables.filter((t) => t.id !== id) }));
    const save = (next: unknown, from = revision) => ask({ type: "layout", floors: next, revision: from }, "menadzer");
    await expect(save(without("t1"))).rejects.toEqual(refused("floor.inUse"));
    expect((await save(without("t2"))).revision).toBe(revision + 1);
    await expect(save(floors)).rejects.toEqual(refused("floor.changedElsewhere"));
    const now = (await ask({ type: "open" }, "menadzer")).open!, [a, b] = now.floors[0].tables;
    [a.num, b.num] = [b.num, a.num]; // two tables change their numbers
    await save(now.floors, now.revision);
    expect((await ask({ type: "open" })).open!.floors).toEqual(now.floors);
    expect((await db.query("select 1 from audit_log where action = 'floor_changed'")).rows).toHaveLength(1);
  });
  test("settings of the plan are the rules of the shop", async () => {
    await ask({ type: "settings", hold: "90", soon: "30", grid: "20" }, "vlasnik");
    expect((await server.readReservations(me.vlasnik, branch)).shop.rules).toMatchObject({ hold_minutes: 90, soon_minutes: 30, grid_size: 20, seats: 80 });
    await expect(ask({ type: "settings", hold: "91", soon: "30", grid: "20" }, "vlasnik")).rejects.toEqual(refused("error.numbers"));
  });
});

