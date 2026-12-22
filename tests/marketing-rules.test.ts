import { describe, expect, test } from "vitest";
import { findProblem, readWords } from "@/core/guard";
import * as m from "@/core/marketing";

/* The rules of paid places and of the protection, without a database. */
const DAY = 86_400_000, NOW = Date.parse("2027-01-10T10:00:00Z");
let n = 0;
const camp = (branch: string, pos: number, from: number, to: number, more: Partial<m.Campaign> = {}): m.Campaign =>
  ({ id: `c${++n}`, branch, town: "tuzla", kind: "featured", pos, from: NOW + from * DAY, to: NOW + to * DAY, pausedAt: null, stopped: false, ...more });
const wish = (more: Partial<m.Wish> = {}): m.Wish => ({ town: "tuzla", branch: "me", kind: "featured", days: 7, want: NOW, ...more });

describe("states", () => {
  test("a campaign is planned, runs, rests, ends or was stopped", () => {
    expect([camp("a", 1, 1, 8), camp("a", 1, -1, 6), camp("a", 1, -1, 6, { pausedAt: NOW }), camp("a", 1, -8, -1), camp("a", 1, -1, 0, { stopped: true })].map((c) => m.stateOf(c, NOW)))
      .toEqual(["scheduled", "active", "paused", "ended", "stopped"]);
  });
  test("a pause moves the end, so no paid day is lost", () => {
    const c = camp("a", 1, -5, 2, { pausedAt: NOW - 3 * DAY });
    expect(m.endOf(c, NOW)).toBe(NOW + 5 * DAY);
    expect(m.resumeAt([c], c, 6, NOW)).toEqual({ pos: 1, to: NOW + 5 * DAY });
  });
  test("the same hour, also when the clock changes", () => {
    const before = Date.parse("2027-03-27T09:00:00Z"); // 10:00 in winter time
    expect(m.plusDays(before, 1)).toBe(Date.parse("2027-03-28T08:00:00Z")); // 10:00 in summer time
  });
});

describe("one position belongs to one shop at a time", () => {
  test("another town and another row do not matter", () => {
    const all = [camp("a", 1, -1, 6)];
    expect(m.freeAt(all, wish(), 1, NOW)).toBe(NOW + 6 * DAY);
    expect(m.freeAt(all, wish(), 2, NOW)).toBe(NOW);
    expect(m.freeAt(all, wish({ town: "sarajevo" }), 1, NOW)).toBe(NOW);
    expect(m.freeAt(all, wish({ kind: "deals" }), 1, NOW)).toBe(NOW);
  });
  test("a shop has a row only once at a time, so the next one begins after it", () => {
    expect(m.freeAt([camp("me", 1, -1, 6)], wish(), 4, NOW)).toBe(NOW + 6 * DAY);
  });
  test("a gap that is too short is skipped", () => {
    expect(m.freeAt([camp("a", 1, -1, 2), camp("b", 1, 5, 12)], wish(), 1, NOW)).toBe(NOW + 12 * DAY);
    expect(m.freeAt([camp("a", 1, -1, 2), camp("b", 1, 5, 12)], wish({ days: 3 }), 1, NOW)).toBe(NOW + 2 * DAY);
  });
  test("stopped and ended campaigns free the position, a paused one keeps it", () => {
    expect(m.freeAt([camp("a", 1, -1, 6, { stopped: true }), camp("b", 1, -9, -1)], wish(), 1, NOW)).toBe(NOW);
    expect(m.freeAt([camp("a", 1, -9, -1, { pausedAt: NOW - 3 * DAY })], wish(), 1, NOW)).toBe(NOW + 2 * DAY);
  });
  test("the list says who is in the way, and the best is the first free one", () => {
    const a = camp("a", 1, -1, 6), list = m.positions([a], wish(), 3, NOW);
    expect(list.map((p) => [p.pos, p.free, p.by?.branch])).toEqual([[1, false, "a"], [2, true, undefined], [3, true, undefined]]);
    expect(m.bestOf(list).pos).toBe(2);
    expect(m.bestOf(m.positions([camp("a", 1, -1, 6), camp("b", 2, -1, 3)], wish(), 2, NOW)).pos).toBe(2);
  });
});

describe("changes by Klopa", () => {
  test("two shops change places", () => {
    const a = camp("a", 1, -1, 6), b = camp("b", 2, -1, 9);
    expect(m.moveTo([a, b], a, 2, NOW, NOW)).toEqual({ changes: [{ id: a.id, pos: 2 }, { id: b.id, pos: 1 }] });
    expect(m.moveTo([a], a, 3, NOW, NOW)).toEqual({ changes: [{ id: a.id, pos: 3 }] });
  });
  test("not when a planned campaign is in the way", () => {
    const a = camp("a", 1, -1, 6), b = camp("b", 2, 3, 9);
    expect(m.moveTo([a, b], a, 2, NOW, NOW)).toEqual({ bad: b });
  });
  test("after a pause it takes another free position, or waits", () => {
    const c = camp("a", 1, -5, 2, { pausedAt: NOW - DAY }), b = camp("b", 1, -1, 9);
    expect(m.resumeAt([c, b], c, 2, NOW)?.pos).toBe(2);
    expect(m.resumeAt([c, b], c, 1, NOW)).toBeNull();
  });
  test("the order of the rows", () => {
    expect(m.moveRow(["brand", "delivery", "deals", "featured"], "featured", 1)).toEqual(["featured", "brand", "delivery", "deals"]);
    expect(m.rowOrder(["deals"])).toEqual(["deals", "brand", "featured", "delivery"]);
  });
});

test("a place needs an offer that exists", () => {
  const none = { free: null, deals: [], codes: 0 };
  expect(m.AD_KINDS.filter((k) => m.fits(none, k))).toEqual(["banner", "brand", "featured"]);
  expect(m.fits({ ...none, free: 0 }, "delivery")).toBe(true);
  expect(m.fits({ ...none, codes: 1 }, "deals")).toBe(true);
});
test("a price is split by days between two periods", () => {
  const c = { price: 1000, from: 0, to: 10 * DAY };
  expect([m.costIn(c, 0, 4 * DAY), m.costIn(c, 4 * DAY, 30 * DAY), m.costIn(c, 20 * DAY, 30 * DAY)]).toEqual([400, 600, 0]);
});
test("favourites hear only about something new", () => {
  const none: m.Offers = { free: null, deals: [], codes: 0 }, sale = (id: string, price: number) => ({ id, price, old_price: 1000 });
  expect(m.freshOffer(none, { ...none, free: 3000 }, 10)).toEqual({ kind: "delivery", dishes: [] });
  expect(m.freshOffer({ ...none, free: 5000 }, { ...none, free: 3000 }, 10)).toBeNull();
  expect(m.freshOffer(none, { ...none, deals: [sale("a", 900), sale("b", 950)] }, 10)).toEqual({ kind: "sale", dishes: ["a"] });
  expect(m.freshOffer({ ...none, deals: [sale("a", 900)] }, { ...none, deals: [sale("a", 800)] }, 10)).toBeNull();
});

describe("protection", () => {
  const words = ["direktno kod nas"];
  test("contacts are refused everywhere, promotion only in names", () => {
    expect(findProblem(["Zovite 061 234 567"], words)?.kind).toBe("contact");
    expect(findProblem(["Besplatna dostava"], words)).toBeNull();
    for (const name of ["Pizza -20%", "Besplatna dostava", "Sniženje", "Burger 20% off"]) expect(findProblem([name], words, true)?.kind, name).toBe("promo");
  });
  test("ordinary names stay allowed", () => {
    for (const name of ["Pizza Capricciosa 32 cm", "Free range piletina", "Sok 0,5 l", "Sir 45% mm"]) expect(findProblem([name], words, true), name).toBeNull();
  });
  test("words of Admin are found without capitals and accents", () => {
    expect(findProblem(["", "Naručite DIREKTNO kod nas!"], words)).toEqual({ kind: "word", text: "Naručite DIREKTNO kod nas!", word: "direktno kod nas" });
    expect(readWords(" Bez aplikacije \n\nbez aplikacije\nviber")).toEqual(["bez aplikacije", "viber"]);
    expect(readWords("ab")).toBeNull();
  });
});
