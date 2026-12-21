import { describe, expect, test } from "vitest";
import { findShops, foodsOf, readFind, type FindShop } from "@/core/find";

const NOW = new Date("2026-12-21T12:00Z"); // Monday, 13:00 in Sarajevo
const shop = (id: string, city: string, type: string, services: string[], opens: string): FindShop & { id: string } => ({
  id, name: `Objekat ${id}`, description_bs: "", description_en: "", city_id: city, city, types: [{ id: type, name_bs: "Ćevabdžinica", name_en: "Grill" }],
  services, hours: [{ weekday: 1, opens, closes: "23:00" }], closedDays: [],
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
});
