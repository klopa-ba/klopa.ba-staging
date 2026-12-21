import { openUntil, type Hours } from "./hours";
import { plain } from "./menu";

/** What a guest can choose on the home page. Everything is in the web address, so a search can be shared. */
export const DIETS = ["vegetarian", "vegan", "gluten_free"] as const;
export type Diet = (typeof DIETS)[number];
export type Find = { q: string; town: string; types: string[]; foods: string[]; services: string[]; diets: Diet[]; open: boolean };
/** Several choices of one row are possible: "type=pizzeria&type=cafe". */
export const ROWS = { types: "type", foods: "food", services: "service" } as const;

type Params = Record<string, string | string[] | undefined>;
const many = (x: string | string[] | undefined) => [...new Set([x ?? []].flat())].filter((y) => /^[a-z_]{1,40}$/.test(y)).slice(0, 30);
const one = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x) ?? "";

/** `town` is the town chosen last time. "all" shows every town. */
export function readFind(params: Params, town = ""): Find {
  const chosen = one(params.town) || town;
  return {
    q: plain(one(params.q).trim()).slice(0, 60), town: chosen === "all" ? "" : chosen, types: many(params.type), foods: many(params.food), services: many(params.service),
    diets: DIETS.filter((d) => params[d] !== undefined), open: params.open !== undefined,
  };
}

export type FindShop = {
  id: string; name: string; description_bs: string; description_en: string; city_id: string; city: string;
  types: { id: string; name_bs: string; name_en: string }[]; services: string[]; hours: Hours[]; closedDays: string[];
};
type FoodType = { id: string; arts: string[] };
/** Food groups of a dish. Without a choice the drawing decides: "pizza*" takes all kinds of pizza. */
export function foodsOf(d: { art: string; food_id: string | null; food_auto: boolean }, foods: FoodType[]): string[] {
  if (!d.food_auto) return d.food_id ? [d.food_id] : [];
  return foods.filter((f) => f.arts.some((a) => (a.endsWith("*") ? d.art.split(":")[0] === a.slice(0, -1) : d.art === a))).map((f) => f.id);
}

/** An available dish that has all chosen labels and a chosen food group. `hit`: it also fits the text. */
export type FindDish = { branch_id: string; hit: boolean };

/** The shops that fit everything that was chosen, each with the dishes that fit. */
export function findShops<S extends FindShop, D extends FindDish>(shops: S[], dishes: D[], f: Find, now: Date): (S & { dishes: D[] })[] {
  return shops.flatMap((s) => {
    if ((f.town && s.city_id !== f.town) || (f.types.length && !s.types.some((x) => f.types.includes(x.id))) || f.services.some((x) => !s.services.includes(x))) return [];
    if (f.open && !openUntil(s.hours, s.closedDays, now)) return [];
    const own = dishes.filter((d) => d.branch_id === s.id), hits = own.filter((d) => d.hit);
    const narrow = f.diets.length > 0 || f.foods.length > 0;
    if (narrow && !own.length) return [];
    const words = plain([s.name, s.description_bs, s.description_en, s.city, ...s.types.flatMap((x) => [x.name_bs, x.name_en])].join(" "));
    if (f.q && !hits.length && !words.includes(f.q)) return [];
    // A shop found by its name shows its fitting dishes only for a diet: "Roma" + vegan.
    return [{ ...s, dishes: hits.length ? hits : narrow ? own : [] }];
  });
}
