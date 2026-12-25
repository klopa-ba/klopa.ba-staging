import { describe, expect, test } from "vitest";
import * as b from "@/core/billing";
import * as form from "@/core/billing-input";

/* The rules of packages and invoices. The amounts are calculated by hand and written as whole feninga: 5900 is 59,00 KM. */
const prices: b.Prices = {
  packages: [
    { id: "start", name_bs: "Start", name_en: "Start", price: 1700, services: ["menu", "languages"] },
    { id: "sales", name_bs: "Prodaja", name_en: "Sales", price: 5900, services: ["menu", "languages", "orders", "tables", "reservations"] },
    { id: "all", name_bs: "Sve", name_en: "Everything", price: 9900, services: [...b.PAID_SERVICES] },
  ],
  services: { menu: 900, languages: 900, orders: 2500, tables: 1900, reservations: 1200, loyalty: 1500, campaigns: 1200, reviews: 1200, reports: 1200 },
};
const line = (ref: string, from: string, to: string | null = null, change: Partial<b.Line> = {}): b.Line => {
  const pack = prices.packages.find((p) => p.id === ref);
  return { id: ref, kind: pack ? "package" : "service", ref, price: pack?.price ?? prices.services[ref as b.PaidService], from, to, stopped: false, ...change };
};
const short = (lines: b.Line[]) => lines.map((l) => `${l.ref} ${l.from}${l.to ? `–${l.to}` : ""}`);
const active = (freeUntil: string | null = null) => ({ status: "active", freeUntil });
const amounts = (shop: b.Shop, lines: b.Line[], month: string) => b.billLines(shop, lines, prices, month).map((l) => l.amount);

describe("months", () => {
  test("over the end of a year", () => expect([b.monthPlus("2026-11", 2), b.monthPlus("2027-01", -1), b.nextMonth("2026-12-31")]).toEqual(["2027-01", "2026-12", "2027-01-01"]));
  test("three free months from the last day of a month", () => expect([b.addMonths("2026-11-30", 3), b.addMonths("2026-12-22", 3), b.addMonths("2027-11-30", 3)]).toEqual(["2027-02-28", "2027-03-22", "2028-02-29"]));
  test("no free months", () => expect([b.freeFrom("2026-12-22", 0), b.freeFrom("2026-12-22", 1)]).toEqual([null, "2027-01-22"]));
});

describe("a month, calculated by hand", () => {
  test("a whole month costs the whole price, however long it is", () => expect(["2026-10", "2026-11", "2027-02"].map((m) => amounts(active(), [line("sales", "2026-10-01")], m))).toEqual([[5900], [5900], [5900]]));
  test("from the 11th of November: 20 of 30 days, 59,00 × 20 / 30 = 39,33", () => expect(b.billLines(active(), [line("sales", "2026-11-11")], prices, "2026-11")).toEqual([{ kind: "package", ref: "sales", name_bs: "Prodaja", name_en: "Sales", price: 5900, inside: ["menu", "languages", "orders", "tables", "reservations"], from: "2026-11-11", until: "2026-11-30", days: 20, paid: 20, of: 30, amount: 3933 }]));
  test("free until the 15th: menu 9,00 × 15/30 = 4,50 and tables 19,00 × 15/30 = 9,50", () => {
    const lines = b.billLines(active("2026-11-15"), [line("menu", "2026-10-10"), line("tables", "2026-10-10")], prices, "2026-11");
    expect(lines).toMatchObject([{ days: 30, paid: 15, amount: 450 }, { days: 30, paid: 15, amount: 950 }]);
    expect(b.totals(lines, 0)).toEqual({ net: 1400, rate: 0, vat: 0, total: 1400 });
    expect(b.totals(lines, 17)).toEqual({ net: 1400, rate: 17, vat: 238, total: 1638 }); // 14,00 × 17 % = 2,38
  });
  test("a change on the 21st of December: start all month 17,00, sales 11 days of 31, 59,00 × 11/31 = 20,94", () => {
    const lines = b.changePlan([line("start", "2026-10-01")], prices, "2026-12-21", "sales", [], true);
    expect(amounts(active(), lines, "2026-12")).toEqual([1700, 2094]);
    expect(b.billLines(active(), lines, prices, "2027-01")).toMatchObject([{ ref: "sales", amount: 5900 }]);
  });
  test("February of a leap year has 29 days: 12,00 × 10/29 = 4,14", () => expect(amounts(active(), [line("reservations", "2028-02-20")], "2028-02")).toEqual([414]));
  test("nothing before the first day, after the last day, in the free months or before the approval", () => {
    expect(b.billLines(active(), [line("sales", "2026-11-01", "2026-12-01")], prices, "2026-10")).toEqual([]);
    expect(b.billLines(active(), [line("sales", "2026-11-01", "2026-12-01")], prices, "2026-12")).toEqual([]);
    expect(amounts(active("2026-11-30"), [line("sales", "2026-11-01")], "2026-11")).toEqual([0]);
    expect(amounts({ status: "pending", freeUntil: null }, [line("sales", "2026-11-01")], "2026-11")).toEqual([0]);
  });
  test("a discount lowers the net amount and the VAT: 59,00 − 10,00 = 49,00, VAT 8,33", () => expect(b.totals([{ amount: 5900 }, { amount: -1000 }], 17)).toEqual({ net: 4900, rate: 17, vat: 833, total: 5733 }));
});

describe("changes of the subscription", () => {
  const T = "2026-12-22";
  test("a package takes in the single services", () => {
    const next = b.changePlan([line("menu", "2026-10-01"), line("tables", "2026-10-01")], prices, T, "sales", ["tables"], true);
    expect(short(next)).toEqual(["menu 2026-10-01–2027-01-01", "tables 2026-10-01–2027-01-01", "sales 2026-12-22"]);
    expect([b.monthly(next), b.packageOf(next), b.extrasOf(next)]).toEqual([5900, "sales", []]);
  });
  test("going back the same day leaves no trace, and later the old line goes on", () => {
    const before = [line("start", "2026-10-01", null, { price: 1500 })], changed = b.changePlan(before, prices, T, "sales", [], true);
    expect(b.changePlan(changed, prices, T, "start", [], true)).toEqual(before);
    expect(short(b.changePlan(changed, prices, "2026-12-24", "start", [], true))).toEqual(["start 2026-10-01", "sales 2026-12-22–2027-01-01"]);
  });
  test("single services, with the menu only when it is needed", () => {
    expect(short(b.changePlan([], prices, T, "", ["languages"], true))).toEqual(["menu 2026-12-22", "languages 2026-12-22"]);
    expect(short(b.changePlan([], prices, T, "", ["reservations"], false))).toEqual(["reservations 2026-12-22"]);
  });
  test("what still works and when it ends", () => {
    const next = b.changePlan([line("sales", "2026-10-01")], prices, T, "start", [], true);
    expect([b.endOf(next, prices, "orders", T), b.endOf(next, prices, "menu", T), b.endOf(next, prices, "reports", T)]).toEqual(["2027-01-01", null, null]);
    expect([b.paidServices(next, prices, T).has("orders"), b.paidServices(next, prices, "2027-01-01").has("orders")]).toEqual([true, false]);
  });
  test("publishing services: the old ends today, nothing is charged twice, other services stay", () => {
    const before = [line("menu", "2026-10-01"), line("languages", "2026-11-01"), line("reservations", "2026-10-01")], next = b.publishPlan(before, prices, T, ["menu", "pickup", "delivery"], "");
    expect(short(next)).toEqual(["reservations 2026-10-01–2026-12-22", "menu 2026-10-01", "languages 2026-11-01", "orders 2026-12-22"]);
    expect(short(b.publishPlan(before, prices, T, ["menu", "tables"], "sales"))).toEqual(["menu 2026-10-01–2026-12-22", "languages 2026-11-01–2026-12-22", "reservations 2026-10-01–2026-12-22", "sales 2026-12-22"]);
    expect(short(b.publishPlan([], prices, T, ["reservations"], ""))).toEqual(["reservations 2026-12-22"]);
  });
  test("an agreed price does not change the months before", () => {
    const next = b.agreePrice([line("sales", "2026-10-01"), line("tables", "2026-12-05"), line("menu", "2026-10-01", "2026-12-01")], T, { sales: 5000, tables: 1000, menu: 1 });
    expect(next.map((l) => [l.ref, l.price, l.from, l.to])).toEqual([["sales", 5900, "2026-10-01", "2026-12-01"], ["sales", 5000, "2026-12-01", null], ["tables", 1000, "2026-12-05", null], ["menu", 900, "2026-10-01", "2026-12-01"]]);
    expect([amounts(active(), next, "2026-11")[0], amounts(active(), next, "2026-12")[0]]).toEqual([5900, 5000]);
  });
  test("suspended and active again", () => {
    const stopped = b.stopPlan([line("sales", "2026-10-01", null, { price: 5000 })], T);
    expect(stopped).toMatchObject([{ to: "2027-01-01", stopped: true }]);
    expect(b.resumePlan(stopped, "2026-12-30")).toEqual([line("sales", "2026-10-01", null, { price: 5000 })]);
    expect(b.resumePlan(stopped, "2027-02-10").map((l) => [l.from, l.to, l.price, l.stopped])).toEqual([["2026-10-01", "2027-01-01", 5000, false], ["2027-02-10", null, 5000, false]]);
  });
  test("what the services of a shop need", () => expect([b.neededFor(["reservations"]), b.neededFor(["pickup"]), b.neededFor(["menu", "delivery", "tables"])]).toEqual([["reservations"], ["menu", "orders"], ["menu", "orders", "tables"]]));
});

describe("invoices and forms", () => {
  test("late begins the day after the due date", () => expect([["sent", "2026-12-22"], ["sent", "2026-12-21"], ["paid", "2026-01-01"], ["draft", null]].map(([status, due]) => b.invoiceStatus({ status: status!, due }, "2026-12-22"))).toEqual(["sent", "overdue", "paid", "draft"]));
  test("the number", () => expect([b.invoiceNo(7, 2026), b.invoiceNo(1234, 2026), b.invoiceNo(null, null)]).toEqual(["007/2026", "1234/2026", ""]));
  test("a file for Excel never holds a formula", () => expect(b.csvText([["Broj", '=HYPERLINK("x")', "-10,50", "-A1", "+387 61", 'Kod "Nane"']])).toBe('\uFEFF"Broj";"\'=HYPERLINK(""x"")";"-10,50";"\'-A1";"+387 61";"Kod ""Nane"""'));
  test("a line with a minus is a discount", () => {
    const id = crypto.randomUUID(), amount = (x: string) => form.invoiceLine.safeParse({ id, lineText: "Popust", amount: x }).data?.amount;
    expect(["-10", "−10,5", "25,00", "0", "10001", "x", "--1"].map(amount)).toEqual([-1000, -1050, 2500, undefined, undefined, undefined, undefined]);
  });
  test("agreed prices and the price list", () => {
    const branch = crypto.randomUUID(), id = crypto.randomUUID();
    expect(form.agreedPrices.parse({ branch, [`price-${id}`]: "49,50" })).toEqual({ branch, prices: { [id]: 4950 } });
    expect([{ [`price-${id}`]: "-1" }, { "price-x": "1" }, { [`price-${id}`]: "10000" }].map((x) => form.agreedPrices.safeParse({ branch, ...x }).success)).toEqual([false, false, false]);
    const list = { ids: "start", free_months: "3", inside: ["start:orders", "all:reports"], "start-name": "Start", "start-name_en": "", "start-price": "17", ...Object.fromEntries(b.PAID_SERVICES.map((s) => [`svc-${s}`, "9"])) };
    expect(form.priceList.parse(list)).toMatchObject({ packages: [{ id: "start", price: 1700, services: ["menu", "orders"] }], free_months: 3 });
    expect([{ free_months: "25" }, { "svc-menu": "" }, { "start-name": "S" }, { "start-price": "-5" }].map((x) => form.priceList.safeParse({ ...list, ...x }).success)).toEqual([false, false, false, false]);
  });
  test("an empty day means no free period", () => expect([form.freePeriod.parse({ branch: crypto.randomUUID(), free: "" }).free, form.freePeriod.safeParse({ branch: crypto.randomUUID(), free: "2026-02-30" }).success]).toEqual([null, false]));
});
