import type { Ride } from "./delivery";
import { openUntil, type Hours } from "./hours";
import { plain } from "./menu";
import type { Rating } from "./reviews";

/** What a guest can choose on the home page. Everything is in the web address, so a search can be shared. */
export const DIETS = ["vegetarian", "vegan", "gluten_free"] as const;
export type Diet = (typeof DIETS)[number];
/** Price ranges of a typical dish: up to 5 KM, 5 to 8 KM, more than 8 KM. */
export const PRICES = ["1", "2", "3"] as const;
export const PRICE_STEPS = [500, 800] as const;
export type PriceRange = (typeof PRICES)[number];
/** "up to 15 minutes" */
export const PREP_STEPS = ["10", "15", "20", "30"] as const;
/** Minutes until the food is at the door, and km from the address of the customer. */
export const TIME_STEPS = ["30", "45", "60"] as const;
export const DIST_STEPS = ["1", "2", "3", "5"] as const;
/** The least average rating. */
export const RATING_STEPS = ["4", "4.5", "4.8"] as const;
/** The order of the shops. "top" is the rating too, after the shops that pay for the place "featured". "near" needs an address. */
export const SORTS = ["top", "rating", "fast", "fee", "near"] as const;
/** A choice that is only on or off. */
export const SWITCHES = ["open", "free", "promo", "halal"] as const;
export type Find = { q: string; town: string; types: string[]; foods: string[]; services: string[]; cuisines: string[]; price: PriceRange[]; diets: Diet[]; prep: string; time: string; dist: string; rating: string; sort: (typeof SORTS)[number] } & Record<(typeof SWITCHES)[number], boolean>;
/** Several choices of one row are possible: "type=pizzeria&type=cafe". */
export const ROWS = { types: "type", foods: "food", services: "service", cuisines: "cuisine" } as const;
export const NO_FILTERS = { types: [], foods: [], services: [], cuisines: [], price: [], diets: [], prep: "", time: "", dist: "", rating: "", open: false, free: false, promo: false, halal: false };
/** How many filters are chosen beside the text, the town and the two rows with pictures. */
export const countFilters = (f: Find) => f.services.length + f.cuisines.length + f.price.length + f.diets.length + [f.open, f.free, f.promo, f.halal, f.prep, f.time, f.dist, f.rating].filter(Boolean).length;

type Params = Record<string, string | string[] | undefined>;
const many = (x: string | string[] | undefined) => [...new Set([x ?? []].flat())].filter((y) => /^[a-z_]{1,40}$/.test(y)).slice(0, 30);
const one = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x) ?? "";

/** `town` is the town chosen last time. "all" shows every town. */
export function readFind(params: Params, town = ""): Find {
  const chosen = one(params.town) || town;
  return {
    q: plain(one(params.q).trim()).slice(0, 60), town: chosen === "all" ? "" : chosen, types: many(params.type), foods: many(params.food), services: many(params.service), cuisines: many(params.cuisine),
    price: PRICES.filter((p) => [params.price ?? []].flat().includes(p)), prep: PREP_STEPS.find((p) => p === one(params.prep)) ?? "", time: TIME_STEPS.find((p) => p === one(params.time)) ?? "", dist: DIST_STEPS.find((p) => p === one(params.dist)) ?? "", rating: RATING_STEPS.find((p) => p === one(params.rating)) ?? "", sort: SORTS.find((s) => s === one(params.sort)) ?? "top",
    diets: DIETS.filter((d) => params[d] !== undefined), open: params.open !== undefined, free: params.free !== undefined, promo: params.promo !== undefined, halal: params.halal !== undefined,
  };
}

/** Filters that Admin switched off do not count, also when they are still in a shared web address. The distance needs an address. */
export const withoutOff = (f: Find, off: string[], address = false): Find => ({
  ...f, dist: address && !off.includes("distance") ? f.dist : "", sort: f.sort === "near" && !address ? "top" : f.sort, time: off.includes("delivery") ? "" : f.time, rating: off.includes("rating") ? "" : f.rating, free: f.free && !off.includes("free"), open: f.open && !off.includes("open"), promo: f.promo && !off.includes("promo"), halal: f.halal && !off.includes("halal"), diets: f.diets.filter((d) => !off.includes(d)),
  price: off.includes("price") ? [] : f.price, prep: off.includes("prep") ? "" : f.prep, cuisines: off.includes("cuisine") ? [] : f.cuisines,
});

type Named = { id: string; name_bs: string; name_en: string };
export type FindShop = {
  id: string; name: string; description_bs: string; description_en: string; city_id: string; city: string;
  types: Named[]; cuisines: Named[];
  /** From the menu, or ticked by the shop. */
  foods: Named[]; services: string[]; hours: Hours[]; closedDays: string[]; halal: boolean; price: PriceRange | null; promo: boolean; prep_minutes: number;
  /** Null: the shop does not deliver at all. */ ride: Ride | null; /** From the address of the customer. Null: one of the two places is not known. */ km: number | null;
  rating: Rating;
};
/** The preparation time says something only when guests can order. */
export const takesOrders = (s: { services: string[] }) => ["tables", "pickup", "delivery"].some((x) => s.services.includes(x));

/** The price of a typical dish: the middle one of the menu, without drinks and dishes outside every group. A café with drinks only is measured by its drinks. */
export function priceRange(dishes: { price: number; main: boolean }[]): PriceRange | null {
  const main = dishes.filter((d) => d.main), list = (main.length ? main : dishes).map((d) => d.price).sort((a, b) => a - b);
  return list.length ? PRICES[PRICE_STEPS.filter((x) => list[Math.floor(list.length / 2)] > x).length] : null;
}

/** A vegan dish is also vegetarian. */
export const suits = (labels: string[], diet: Diet) => labels.includes(diet) || (diet === "vegetarian" && labels.includes("vegan"));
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
    if ((f.cuisines.length && !s.cuisines.some((x) => f.cuisines.includes(x.id))) || (f.price.length && !(s.price && f.price.includes(s.price)))) return [];
    if ((f.halal && !s.halal) || (f.promo && !s.promo) || (f.prep && !(takesOrders(s) && s.prep_minutes <= Number(f.prep)))) return [];
    if ((f.free && !(s.ride && !s.ride.out && (s.ride.free !== null || !s.ride.fee))) || (f.time && !(s.ride && !s.ride.out && s.ride.minutes <= Number(f.time))) || (f.dist && !(s.km !== null && s.km <= Number(f.dist)))) return [];
    if (f.rating && s.rating.avg < Number(f.rating)) return [];
    if (f.open && !openUntil(s.hours, s.closedDays, now)) return [];
    const own = dishes.filter((d) => d.branch_id === s.id), hits = own.filter((d) => d.hit);
    const narrow = f.diets.length > 0 || f.foods.length > 0;
    // Food that the shop ticked itself has no dish. A diet always needs one.
    if (narrow && !own.length && (f.diets.length || !s.foods.some((x) => f.foods.includes(x.id)))) return [];
    const words = plain([s.name, s.description_bs, s.description_en, s.city, ...[...s.types, ...s.cuisines, ...s.foods].flatMap((x) => [x.name_bs, x.name_en])].join(" "));
    if (f.q && !hits.length && !words.includes(f.q)) return [];
    // A shop found by its name shows its fitting dishes only for a diet: "Roma" + vegan.
    return [{ ...s, dishes: hits.length ? hits : narrow ? own : [] }];
  });
}

/** Open shops first, then the chosen order. Shops without a rating, a time, a delivery price or a known place come last. */
export function sortShops<S extends { until: string | null; prep_minutes: number; services: string[]; ride: Ride | null; km: number | null; rating: Rating; ads?: { featured?: number } }>(shops: S[], sort: Find["sort"]): S[] {
  const LAST = 1e9, ride = (s: S) => (s.ride && !s.ride.out ? s.ride : null);
  const time = (s: S) => (sort === "fast" ? (takesOrders(s) ? ride(s)?.minutes ?? s.prep_minutes : LAST) : sort === "fee" ? ride(s)?.fee ?? LAST : sort === "near" ? s.km ?? LAST : sort === "top" && s.ads?.featured ? s.ads.featured - 1000 : -s.rating.avg);
  return [...shops].sort((a, b) => Number(Boolean(b.until)) - Number(Boolean(a.until)) || time(a) - time(b));
}
