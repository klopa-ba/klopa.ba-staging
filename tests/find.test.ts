import { describe, expect, test } from "vitest";
import { findShops, foodsOf, priceRange, readFind, sortShops, suits, withoutOff, type FindShop } from "@/core/find";

const NOW = new Date("2026-12-21T12:00Z"); // Monday, 13:00 in Sarajevo
const shop = (id: string, city: string, type: string, services: string[], opens: string): FindShop & { id: string } => ({
  id, name: `Objekat ${id}`, description_bs: "", description_en: "", city_id: city, city, types: [{ id: type, name_bs: "Ćevabdžinica", name_en: "Grill" }],
  services, hours: [{ weekday: 1, opens, closes: "23:00" }], closedDays: [], cuisines: [], foods: [], halal: false, price: null, promo: false, prep_minutes: 20, ride: null, km: null, rating: { avg: 0, n: 0 },
});
const SHOPS = [shop("A", "tuzla", "grill", ["menu"], "08:00"), shop("B", "mostar", "cafe", ["menu", "delivery"], "18:00")];
const DISHES = [{ branch_id: "B", hit: true }, { branch_id: "B", hit: false }];
const names = (params: Record<string, string>, dishes = [] as typeof DISHES, town = "") => findShops(SHOPS, dishes, readFind(params, town), NOW).map((s) => s.id);

describe("home search", () => {
  test("no choice shows all", () => expect(names({})).toEqual(["A", "B"]));
  test("each filter", () => {
    expect([names({ town: "tuzla" }), names({ type: "cafe" }), names({ service: "delivery" }), names({ open: "on" })]).toEqual([["A"], ["B"], ["B"], ["A"]]);
  });
  test("filters work together", () => expect(names({ service: "delivery", open: "on" })).toEqual([]));
  test("one of the types, but every service", () => {
    const found = (params: Record<string, string[]>) => findShops(SHOPS, [], readFind(params), NOW).map((s) => s.id);
    expect(found({ type: ["grill", "cafe"] })).toEqual(["A", "B"]);
    expect(found({ service: ["menu", "delivery"] })).toEqual(["B"]);
  });
  test("the drawing decides the food group, unless one is chosen", () => {
    const foods = [{ id: "pizza", arts: ["pizza*"] }, { id: "soup", arts: ["soup"] }], of = (art: string, food_auto = true, food_id: string | null = null) => foodsOf({ art, food_auto, food_id }, foods);
    expect([of("pizza"), of("pizza:veg"), of("soup"), of("bread"), of("pizza", false), of("bread", false, "soup")]).toEqual([["pizza"], ["pizza"], ["soup"], [], [], ["soup"]]);
  });
  test("text without special letters finds the type", () => expect(names({ q: " CEVAB " })).toEqual(["A", "B"]));
  test("a fitting dish finds the shop and only that dish is shown", () => {
    const found = findShops(SHOPS, DISHES, readFind({ q: "burek" }), NOW);
    expect(found.map((s) => [s.id, s.dishes.length])).toEqual([["B", 1]]);
  });
  test("a diet needs a dish that fits", () => {
    expect(names({ vegan: "on" }, DISHES)).toEqual(["B"]);
    expect(names({ vegan: "on" })).toEqual([]);
  });
  test("the remembered town, unless another one or all is chosen", () => {
    expect([names({}, [], "mostar"), names({ town: "tuzla" }, [], "mostar"), names({ town: "all" }, [], "mostar")]).toEqual([["B"], ["A"], ["A", "B"]]);
  });
  test("price, offers, halal, cuisine and preparation time", () => {
    const rich = [{ ...SHOPS[0], halal: true, price: "1" as const, prep_minutes: 10 }, { ...SHOPS[1], promo: true, price: "3" as const, cuisines: [{ id: "asian", name_bs: "Azijska", name_en: "Asian" }] }];
    const found = (params: Record<string, string | string[]>) => findShops(rich, [], readFind(params), NOW).map((s) => s.id);
    expect([found({ halal: "on" }), found({ promo: "on" }), found({ cuisine: "asian" }), found({ price: "1" }), found({ price: ["1", "3"] }), found({ price: "9" })]).toEqual([["A"], ["B"], ["B"], ["A"], ["A", "B"], ["A", "B"]]);
    // "A" is quicker, but takes no orders.
    expect([found({ prep: "20" }), found({ prep: "15" }), found({ q: "azijska" })]).toEqual([["B"], [], ["B"]]);
  });
  test("the middle price, without drinks", () => {
    const main = (price: number) => ({ price, main: true });
    expect([priceRange([]), priceRange([main(500)]), priceRange([main(400), main(600), main(1500)]), priceRange([main(900), { price: 200, main: false }, { price: 200, main: false }]), priceRange([{ price: 200, main: false }])]).toEqual([null, "1", "2", "3", "1"]);
  });
  test("a vegan dish is also vegetarian, but not the other way round", () => expect([suits(["vegan"], "vegetarian"), suits(["vegetarian"], "vegan")]).toEqual([true, false]));
  test("open shops come first, then the quickest that take orders", () => {
    const s = (id: string, until: string | null, prep_minutes: number, services = ["pickup"], avg = 0) => ({ id, until, prep_minutes, services, ride: null, km: null, rating: { avg, n: 1 } }), list = [s("a", null, 5), s("b", "22:00", 30), s("c", "22:00", 5, ["menu"]), s("d", "22:00", 10)];
    expect([sortShops(list, "top"), sortShops(list, "fast")].map((x) => x.map((y) => y.id).join(""))).toEqual(["bcda", "dbca"]);
    const rated = [s("a", null, 5, [], 5), s("b", "22:00", 5, [], 4.1), s("c", "22:00", 5), s("d", "22:00", 5, [], 4.8)];
    expect([sortShops(rated, "top"), sortShops(rated, "rating")].map((x) => x.map((y) => y.id).join(""))).toEqual(["dbca", "dbca"]);
  });
  test("a filter that Admin switched off does not count", () => {
    const all = readFind({ open: "on", promo: "on", halal: "on", price: "1", prep: "10", cuisine: "asian", vegan: "on" });
    expect(withoutOff(all, ["open", "promo", "halal", "price", "prep", "cuisine", "vegan"])).toEqual(readFind({}));
    expect(withoutOff(all, [])).toEqual(all);
  });
});
