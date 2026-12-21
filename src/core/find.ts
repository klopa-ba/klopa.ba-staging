import { openUntil, type Hours } from "./hours";
import { plain } from "./menu";

/** What a guest can choose on the home page. Everything is in the web address, so a search can be shared. */
export const DIETS = ["vegetarian", "vegan", "gluten_free"] as const;
export type Diet = (typeof DIETS)[number];
export type Find = { q: string; town: string; type: string; service: string; diets: Diet[]; open: boolean };

type Params = Record<string, string | string[] | undefined>;
const one = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x) ?? "";

/** `town` is the town chosen last time. "all" shows every town. */
export function readFind(params: Params, town = ""): Find {
  const chosen = one(params.town) || town;
  return {
    q: plain(one(params.q).trim()).slice(0, 60), town: chosen === "all" ? "" : chosen, type: one(params.type), service: one(params.service),
    diets: DIETS.filter((d) => params[d] !== undefined), open: params.open !== undefined,
  };
}

export type FindShop = {
  id: string; name: string; description_bs: string; description_en: string; city_id: string; city: string;
  types: { id: string; name_bs: string; name_en: string }[]; services: string[]; hours: Hours[]; closedDays: string[];
};
/** An available dish that has all chosen labels. `hit`: it also fits the text. */
export type FindDish = { branch_id: string; hit: boolean };

/** The shops that fit everything that was chosen, each with the dishes that fit. */
export function findShops<S extends FindShop, D extends FindDish>(shops: S[], dishes: D[], f: Find, now: Date): (S & { dishes: D[] })[] {
  return shops.flatMap((s) => {
    if ((f.town && s.city_id !== f.town) || (f.type && !s.types.some((x) => x.id === f.type)) || (f.service && !s.services.includes(f.service))) return [];
    if (f.open && !openUntil(s.hours, s.closedDays, now)) return [];
    const own = dishes.filter((d) => d.branch_id === s.id), hits = own.filter((d) => d.hit);
    if (f.diets.length && !own.length) return [];
    const words = plain([s.name, s.description_bs, s.description_en, s.city, ...s.types.flatMap((x) => [x.name_bs, x.name_en])].join(" "));
    if (f.q && !hits.length && !words.includes(f.q)) return [];
    // A shop found by its name shows its fitting dishes only for a diet: "Roma" + vegan.
    return [{ ...s, dishes: hits.length ? hits : f.diets.length ? own : [] }];
  });
}
