import { describe, expect, test } from "vitest";
import { savedSecrets, withSecret } from "@/core/booking-links";
import { DEFAULT_RULES, fits, freeTables, isAhead, mostGuests, occupied, hasNumber, phoneKey, pickTable, problem, shownStatus, slots, suggestTables, tablesFit, type BookShop, type Busy, type Times } from "@/core/bookings";
import { floorDay, floorPlan, importPlan, type Floor } from "@/core/floor";
import { dayPlus, localTime, MIN, minuteOf, moment } from "@/core/hours";
import { dayLabel, whenLabel } from "@/i18n/when";

const DAY = "2027-01-15", at = (minutes: number, day = DAY) => moment(day, minutes), H = 60, NOW = at(8 * H);
const table = (id: string, seats: number) => ({ id, name: id, seats, area: "Sala", reservable: true });
const busy = (from: number, to: number, guests: number, ...tableIds: string[]): Busy => ({ id: `b${from}`, start: at(from), end: at(to), guests, tableIds });
const shop = (change: Partial<BookShop> = {}): BookShop => ({ on: true, rules: DEFAULT_RULES, tables: [table("two", 2), table("four", 4), table("six", 6)], blocks: [], busy: [], days: [{ day: DAY, opens: at(10 * H), closes: at(22 * H) }], ...change });
const clock = (s: BookShop, guests = 2, how = {}) => slots(s, DAY, guests, { now: NOW, ...how }).filter((x) => x.free).map((x) => localTime(new Date(x.at)).time);

describe("Sarajevo time", () => {
  test.each([["2027-01-15", "2027-01-15T11:00:00.000Z"], ["2027-07-15", "2027-07-15T10:00:00.000Z"]])("noon on %s", (day, utc) => expect(new Date(moment(day, 12 * H)).toISOString()).toBe(utc));
  test("the days on which the clock changes", () => {
    for (const day of ["2027-03-28", "2027-10-31"]) for (const minutes of [0, 9 * H, 23 * H + 30]) expect(minuteOf(moment(day, minutes), day)).toBe(minutes);
  });
  test("minutes of the day before and after", () => {
    expect(minuteOf(at(23 * H, dayPlus(DAY, -1)), DAY)).toBe(0);
    expect(minuteOf(at(H, dayPlus(DAY, 1)), DAY)).toBe(1440 + H);
  });
  test("labels", () => {
    expect(dayLabel("bs", DAY, DAY)).toBe("Danas · 15.1., petak");
    expect(whenLabel("en", at(19 * H + 30, "2027-01-16"), DAY)).toBe("Tomorrow · 16.1., Saturday · 19:30");
  });
});

describe("free times", () => {
  test("every half hour, and the whole visit ends before closing", () => expect([clock(shop()).at(0), clock(shop()).at(1), clock(shop()).at(-1)]).toEqual(["10:00", "10:30", "20:00"]));
  test("guests reserve an hour ahead, staff at once and in quarters", () => {
    expect(clock(shop(), 2, { now: at(12 * H + 10) })[0]).toBe("13:30");
    expect(clock(shop(), 2, { now: at(12 * H + 10), staff: true })[0]).toBe("12:15");
  });
  test("not during a blocked time", () => expect(clock(shop({ blocks: [{ start: at(14 * H), end: at(15 * H) }] })).filter((t) => t > "12:00" && t < "15:00")).toEqual([]));
  test("full when no seats are left at any moment of the visit", () => {
    const s = shop({ rules: { ...DEFAULT_RULES, seats: 10 }, busy: [busy(12 * H, 14 * H, 5, "six"), busy(13 * H, 15 * H, 4, "four")] });
    expect(fits(s, { at: at(11 * H + 30), guests: 1, duration: 120 })).toBe(true);
    expect(fits(s, { at: at(11 * H + 30), guests: 2, duration: 120 })).toBe(false);
    expect(fits(s, { at: at(15 * H), guests: 10, duration: 120 })).toBe(true);
  });
  test("one visit may begin when another one ends", () => {
    const s = shop({ busy: [busy(12 * H, 14 * H, 2, "two")] }), free = (m: number) => freeTables(s, { at: at(m), duration: 120 }).some((x) => x.id === "two");
    expect([free(10 * H), free(10 * H + 30), free(13 * H + 30), free(14 * H)]).toEqual([true, false, false, true]);
  });
  test("closed days, paused shops and too many guests", () => {
    const how = { now: NOW }, a = { day: DAY, at: at(12 * H), guests: 2 };
    expect(problem(shop(), a, how)).toBeNull();
    expect(problem(shop({ days: [] }), a, how)).toBe("book.taken");
    expect(problem(shop({ on: false }), a, how)).toBe("book.off");
    expect(problem(shop(), { ...a, guests: 9 }, how)).toBe("book.badGuests");
    expect(problem(shop(), { ...a, at: a.at + 7 * MIN }, how)).toBe("book.taken");
    expect([mostGuests(shop()), mostGuests(shop(), true), mostGuests(shop({ tables: [] }))]).toEqual([8, 12, 0]);
  });
});

describe("tables", () => {
  const a = (guests: number) => ({ at: at(12 * H), guests, duration: 120 });
  test("the smallest one that is big enough", () => expect([1, 2, 3, 5, 7].map((n) => pickTable(shop(), a(n)))).toEqual(["two", "two", "four", "six", null]));
  test("several for a large group", () => expect([suggestTables(shop(), a(7)), suggestTables(shop(), a(12)), suggestTables(shop(), a(13))]).toEqual([["six", "four"], ["six", "four", "two"], []]));
  test("chosen tables must be free, known and have enough seats", () => {
    const s = shop({ busy: [busy(11 * H, 13 * H, 2, "two")] });
    expect([["four"], ["two"], ["two", "six"], [], ["four", "nothing"], ["six", "four"]].map((ids) => tablesFit(s, a(4), ids))).toEqual([true, false, false, false, false, true]);
  });
});

describe("one reservation", () => {
  const b = (change: Partial<Times>): Times => ({ status: "confirmed", at: at(12 * H), duration: 120, seatedAt: null, completedAt: null, ...change });
  test("what it shows as time goes by", () => {
    expect([shownStatus(b({ status: "pending" }), at(11 * H)), shownStatus(b({ status: "pending" }), at(13 * H)), shownStatus(b({}), at(13 * H)), shownStatus(b({}), at(14 * H))]).toEqual(["pending", "expired", "confirmed", "done"]);
    expect(isAhead(b({}), at(14 * H))).toBe(false);
  });
  test("guests who stay longer keep the table, but not until the next day", () => {
    const seated = b({ status: "seated", seatedAt: at(11 * H + 50) });
    expect(occupied(seated, at(15 * H))).toEqual({ start: at(11 * H + 50), end: at(15 * H) + MIN });
    expect(occupied(seated, at(27 * H)).end).toBe(at(14 * H));
    expect(shownStatus(seated, at(27 * H))).toBe("done");
  });
});

test("one phone number, however it is written", () => {
  for (const x of ["061 234 567", "061/234-567", "+387 61 234 567", "0038761234567", "+387 061 234 567"]) expect(phoneKey(x)).toBe("061234567");
  expect(phoneKey("+49 151 2345")).toBe("00491512345");
  expect(phoneKey("")).toBe("");
});

test("a search finds a number, however it is written", () => {
  for (const x of ["061 234 567", "+387 61 234 567", "0038761234567", "+387 61", "61/234", "234-567", "Ana 061 234 567"]) expect(hasNumber("061234567", x), x).toBe(true);
  expect(hasNumber("+387 61 234 567", "061 234")).toBe(true);
  for (const x of ["", "Ana", "+", "062", "+387 62 234 567"]) expect(hasNumber("061234567", x), x).toBe(false);
});

test("the device keeps the newest 20 links, and nothing that is not a link", () => {
  const secret = (n: number) => String(n).padStart(32, "x"), all = Array.from({ length: 25 }, (_, i) => secret(i)).reduce((cookie, s) => withSecret(cookie, s), "");
  expect(savedSecrets(all)).toEqual(Array.from({ length: 20 }, (_, i) => secret(24 - i)));
  expect(withSecret(all, secret(24))).toBe(all);
  expect(savedSecrets("abc.<script>..")).toEqual([]);
});

describe("floor plan", () => {
  const drawn = (id: string, num: string, seats = 4) => ({ id, num, shape: "square" as const, x: 0, y: 0, w: 50, h: 50, rot: 0, seats, reservable: true });
  const plan = (id: string, tables: Floor["tables"], name = id): Floor => ({ id, name, tables, sections: [], objects: [] });
  test("two tables cannot have the same number or key, and code is not a name", () => {
    expect(floorPlan.safeParse([plan("a", [drawn("t1", "1")]), plan("b", [drawn("t2", "2")])]).success).toBe(true);
    for (const wrong of [[drawn("t1", "1"), drawn("t2", " 1")], [drawn("t1", "1"), drawn("t1", "2")], [drawn("t1", "<b>")], [drawn("t1", "1", 31)], [drawn('x" y', "1")]]) expect(floorPlan.safeParse([plan("a", wrong)]).success).toBe(false);
    expect(floorPlan.safeParse([]).success).toBe(false);
  });
  test("a plan from a file keeps the tables that already exist", () => {
    const result = importPlan([plan("ground", [drawn("t1", "1", 2), drawn("t2", "2", 6)])], [plan("ground", [drawn("t2", "1", 8), drawn("t1", "9")])], "Old");
    expect(result.map((f) => f.tables.map((t) => [t.id, t.num, t.seats]))).toEqual([[["t1", "1", 2], ["t1-n", "9", 4]], [["t2", "2", 6]]]);
    expect(result[1]).toMatchObject({ id: "ground-", name: "ground · Old" });
    expect(floorPlan.safeParse(result).success).toBe(true);
  });
  test("one day, with a visit that began the day before", () => {
    const row = (id: string, from: number, duration: number) => ({ id, name: id, phone: "", note: "", guests: 2, tableIds: ["two"], status: "confirmed" as const, at: at(from), duration, seatedAt: null, completedAt: null });
    const day = floorDay(DAY, [row("late", 21 * H, 240), row("night", -H, 120), row("other", 25 * H, 60)], [{ start: at(-H), end: at(H) }], { opens: "10:00", closes: "22:00" }, DEFAULT_RULES, at(-2 * H));
    expect(day.reservations.map((r) => [r.id, r.start, r.duration])).toEqual([["night", 0, 60], ["late", 21 * H, 240]]);
    expect(day.blocks).toEqual([{ start: 0, end: H }]);
    expect([day.settings.openFrom, day.settings.openTo]).toEqual(["0:00", "25:00"]);
  });
});
