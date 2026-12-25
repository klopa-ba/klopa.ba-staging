import { describe, expect, test } from "vitest";
import { orderSearch, qrRules, staffOrder } from "@/core/order-input";
import { canReject, DEFAULT_ORDER_RULES, isAllergy, nextStep, priceLine, putLine, readVisit, STATUS_IDS, unanswered, waiting, type Group, type Line } from "@/core/orders";
import { canFail, faultsFor, outcomeOf } from "@/core/pickup";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, MIN = 60_000;
const size: Group = { id: id(1), kind: "single", name_bs: "Veličina", name_en: "Size", choices: [{ id: id(2), name_bs: "Mala", name_en: "Small", price: 0 }, { id: id(3), name_bs: "Velika", name_en: "Large", price: 400 }] };
const extras: Group = { id: id(4), kind: "multi", name_bs: "Dodaci", name_en: "Extras", choices: [{ id: id(5), name_bs: "Sir", name_en: "Cheese", price: 150 }, { id: id(6), name_bs: "Luk", name_en: "Onion", price: 50 }] };
const dish = { id: id(7), name_bs: "Pizza", name_en: "Pizza", price: 1000, available: true, groups: [id(1), id(4)], parts: [{ id: id(8), name_bs: "bosiljak", name_en: "basil" }] };
const line = (change: Partial<Line> = {}): Line => ({ dish: id(7), qty: 1, choices: { [id(1)]: [id(2)] }, without: [], note: "", ...change });
const price = (change: Partial<Line> = {}, d = dish) => priceLine(line(change), d, [size, extras])?.unit ?? null;

describe("the price of a dish with choices", () => {
  test("size and extras are added", () => {
    expect(price()).toBe(1000);
    expect(price({ choices: { [id(1)]: [id(3)], [id(4)]: [id(5), id(6)] }, without: [id(8)] })).toBe(1600);
  });
  test("the same extra twice counts once", () => expect(price({ choices: { [id(1)]: [id(2)], [id(4)]: [id(5), id(5)] } })).toBe(1150));
  test("exactly one size, only existing choices, only an available dish", () => {
    expect(price({ choices: {} })).toBeNull();
    expect(price({ choices: { [id(1)]: [id(2), id(3)] } })).toBeNull();
    expect(price({ choices: { [id(1)]: [id(5)] } })).toBeNull();
    expect(price({ choices: { [id(1)]: [id(2)], [id(9)]: [id(5)] } })).toBeNull();
    expect(price({ without: [id(9)] })).toBeNull();
    expect(price({}, { ...dish, available: false })).toBeNull();
  });
});

test("equal lines become one, a changed line keeps its place", () => {
  const a = line(), b = line({ note: "vruće" });
  expect(putLine([a], line({ qty: 2 }), 20)).toEqual([line({ qty: 3 })]);
  expect(putLine([a], line({ qty: 20 }), 20)[0].qty).toBe(20);
  expect(putLine([a, b], line({ note: "x" }), 20, 0).map((l) => l.note)).toEqual(["x", "vruće"]);
  expect(putLine([a, b], line(), 20, 1)).toEqual([line({ qty: 2 })]);
});

test("steps with a few and with all steps", () => {
  const next = (status: string, flow: string, kind = "order") => nextStep({ kind, status }, flow);
  expect(["new", "accepted", "preparing", "ready", "completed", "rejected"].map((s) => next(s, "full"))).toEqual([null, "preparing", "ready", "completed", null, null]);
  expect(["accepted", "preparing", "ready"].map((s) => next(s, "simple"))).toEqual(["completed", "completed", "completed"]);
  expect(next("preparing", "full", "waiter")).toBe("completed");
  expect(STATUS_IDS.filter((status) => canReject({ status }))).toEqual(["new"]);
  expect(STATUS_IDS.filter((status) => canFail({ kind: "order", status }))).toEqual(["accepted", "preparing", "ready", "delivering"]);
  expect(canFail({ kind: "bill", status: "preparing" })).toBe(false);
});
test("why an accepted order may fail", () => {
  const f = (channel: string, status: string, flow = "full") => faultsFor({ channel, status }, flow);
  expect([f("tables", "ready"), f("tables", "preparing", "simple")]).toEqual([["missing", "other"], ["missing", "other"]]);
  expect([f("pickup", "preparing"), f("pickup", "ready")]).toEqual([["missing", "other"], ["missing", "other", "absent", "refused", "payment"]]);
  expect([f("delivery", "ready"), f("delivery", "delivering")]).toEqual([["missing", "delivery", "other"], ["missing", "delivery", "other", "noAnswer", "wrongAddress", "refused", "payment"]]);
  const o = (status: string, channel: string, more = {}) => outcomeOf({ status, channel, ...more });
  expect([o("noshow", "pickup"), o("noshow", "delivery"), o("noshow", "delivery", { issueType: "payment" }), o("unfulfilled", "delivery", { reason: "delivery" }), o("unfulfilled", "delivery", { reason: "missing" }), o("completed", "delivery")]).toEqual(["noshow", "undelivered", "unpaid", "undelivered", "unfulfilled", "completed"]);
});
test("colours of waiting", () => {
  const o = { status: "new", createdAt: 0 };
  expect([1, 2, 4].map((m) => unanswered(o, DEFAULT_ORDER_RULES, m * MIN))).toEqual(["", "warn", "late"]);
  expect([14, 15, 20].map((m) => waiting({ ...o, status: "preparing" }, DEFAULT_ORDER_RULES, m * MIN))).toEqual(["", "warn", "late"]);
  expect(waiting({ ...o, status: "completed" }, DEFAULT_ORDER_RULES, 99 * MIN)).toBe("");
});
test("allergies in both languages", () => expect([isAllergy("Alergija na orahe"), isAllergy("", "ALLERGIC to nuts"), isAllergy("bez luka")]).toEqual([true, true, false]));
test("a cookie that somebody changed is not a visit", () => {
  const good = `${"a".repeat(32)}.1700000000000.${"b".repeat(32)}`;
  expect(readVisit(good)).toMatchObject({ at: 1700000000000 });
  for (const bad of [undefined, "", "abc", good.slice(0, -1), good.replace("17", "x7"), `'${good}`]) expect(readVisit(bad)).toBeNull();
});
test("wrong input from outside", () => {
  const send = (lines: unknown) => staffOrder.safeParse({ branch: id(1), once: id(2), table: "t1", total: "0", lines: JSON.stringify(lines) }).success;
  expect([[line()], [], [line({ qty: 0 })], [line({ qty: 51 })], [line({ qty: 1.5 })], "x"].map(send)).toEqual([true, false, false, false, false, false]);
  expect(staffOrder.safeParse({ branch: id(1), once: id(2), table: "t1", total: "0", lines: "{" }).success).toBe(false);
  const times = { branch: id(1), session_minutes: "180", call_pause: "60", order_pause: "30", remind_minutes: "2", escalate_minutes: "4", close_minutes: "30" };
  expect(qrRules.safeParse(times).success).toBe(true);
  expect(qrRules.safeParse({ ...times, escalate_minutes: "1" }).success).toBe(false);
  expect(orderSearch.parse({ page: "-4", days: "99", status: "x", from: "yesterday" })).toEqual({ q: "", days: 30, from: "", to: "", status: "", type: "", city: "", shop: "", page: 1 });
});
