import { describe, expect, test } from "vitest";
import { localTime, openUntil } from "@/core/hours";
import { contradicts, formatMoney, parseMoney, plain, slugFor } from "@/core/menu";
import { dish } from "@/core/menu-input";

test.each([["12,50", 1250], ["12.5", 1250], ["12", 1200], [" 0,05 ", 5], ["999,99", 99999]])("price %s", (text, value) => expect(parseMoney(text)).toBe(value));
test.each(["", "abc", "-5", "1000", "12,505", "1.200,00", "1e3"])("not a price: %s", (text) => expect(parseMoney(text)).toBeNull());
test("prices are shown with a comma", () => expect([formatMoney(1250), formatMoney(5)]).toEqual(["12,50 KM", "0,05 KM"]));

test("labels must fit the allergens", () => {
  expect(contradicts(["vegan"], ["milk"])).toBe(true);
  expect(contradicts(["vegetarian"], ["molluscs"])).toBe(true);
  expect(contradicts(["gluten_free"], ["gluten"])).toBe(true);
  expect(contradicts(["vegetarian"], ["milk", "eggs"])).toBe(false);
});
test("a dish with a price of 0 is refused", () => {
  const input = { branch: crypto.randomUUID(), category: crypto.randomUUID(), name: "Test", name_en: "", description_bs: "", description_en: "", highlight: "", highlight_en: "", old_price: "", allergens: [], labels: [] };
  expect(dish.safeParse({ ...input, price: "0" }).success).toBe(false);
  expect(dish.safeParse({ ...input, price: "3" }).success).toBe(true);
});

test("web address of a shop", () => {
  expect(slugFor("Ćevabdžinica Đule & sin", [])).toBe("cevabdzinica-dule-sin");
  expect(slugFor("Roma", ["roma", "roma-2"])).toBe("roma-3");
  expect(slugFor("!!!", [])).toBe("objekat");
  expect(plain("Ćevapi ŽŠĐ")).toBe("cevapi zsd");
});

describe("open now", () => {
  // 21 December 2026 is a Monday. Sarajevo is one hour ahead of UTC in winter and two in summer.
  const week = [{ weekday: 1, opens: "08:00", closes: "16:00" }, { weekday: 5, opens: "18:00", closes: "02:00" }];
  test.each([
    ["Monday 07:59", "2026-12-21T06:59Z", null],
    ["Monday 08:00", "2026-12-21T07:00Z", "16:00"],
    ["Monday 16:00", "2026-12-21T15:00Z", null],
    ["Friday 23:30", "2026-12-25T22:30Z", "02:00"],
    ["Saturday 01:59", "2026-12-26T00:59Z", "02:00"],
    ["Saturday 02:00", "2026-12-26T01:00Z", null],
    ["Tuesday", "2026-12-22T11:00Z", null],
  ])("%s", (_, at, closes) => expect(openUntil(week, [], new Date(at))).toBe(closes));

  test("a closed day, and the night after it", () => {
    expect(openUntil(week, ["2026-12-21"], new Date("2026-12-21T11:00Z"))).toBeNull();
    expect(openUntil(week, ["2026-12-25"], new Date("2026-12-26T00:30Z"))).toBeNull();
    expect(openUntil(week, ["2026-12-26"], new Date("2026-12-26T00:30Z"))).toBe("02:00");
  });
  test("summer time", () => expect(localTime(new Date("2026-07-01T22:30Z"))).toEqual({ day: "2026-07-02", weekday: 4, time: "00:30" }));
});
