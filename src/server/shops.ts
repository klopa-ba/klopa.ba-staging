import "server-only";
import { sql } from "kysely";
import { currentIn, driveTo, rideFrom, type Address } from "@/core/delivery";
import { findShops, foodsOf, priceRange, suits, withoutOff, type Find } from "@/core/find";
import { localTime } from "@/core/hours";
import { isOn } from "@/core/loyalty";
import { bestDeals } from "@/core/marketing";
import { NO_RATING } from "@/core/reviews";
import { SERVICES } from "@/core/shop";
import { asVisitor } from "@/db";
import { readShownCodes } from "./codes";
import { delivers, readAreas } from "./delivery";
import { readShownAds } from "./marketing";
import { readPrograms } from "./loyalty";
import { readRatings } from "./reviews";

/** The same as `plain` in src/core/menu.ts, but inside PostgreSQL. */
const plainSql = (column: string) => sql`translate(lower(${sql.ref(column)}), 'čćšžđáàâäéèêëíìîïóòôöúùûü', 'ccszdaaaaeeeeiiiioooouuuu')`;

/** Shops on the marketplace that fit the search, and the choices that lead to a shop. Shops that open only by their link are left out. With the addresses of a customer the delivery is the one to their door. */
export const searchShops = (wanted: Find, addresses: Pick<Address, "city" | "at">[] = []) =>
  asVisitor(async (db) => {
    const { filters_off: off } = await db.selectFrom("platform_settings").select("filters_off").executeTakeFirstOrThrow();
    const f = withoutOff(wanted, off, addresses.length > 0);
    const list = await db
      .selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").leftJoin("photos as p", (j) => j.onRef("p.branch_id", "=", "b.id").on("p.dish_id", "is", null))
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.logo_text", "b.color", "b.cover_color", "b.art", "b.halal", "b.prep_minutes", "b.city_id", "c.name as city", "p.id as cover"])
      .where("b.listed", "=", true).where("c.active", "=", true).orderBy("c.position").orderBy("b.name").execute();
    const ids = list.map((s) => s.id), towns = await db.selectFrom("cities").select(["id", "name"]).where("active", "=", true).orderBy("position").execute();
    if (!ids.length) return { find: f, off, shops: [], towns, types: [], foods: [], cuisines: [], services: [] };

    const services = await db.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", ids).execute();
    const types = await db.selectFrom("branch_types as b").innerJoin("business_types as t", "t.id", "b.type_id")
      .select(["b.branch_id", "t.id", "t.name_bs", "t.name_en", "t.many_bs", "t.many_en", "t.art", "t.position"]).where("b.branch_id", "in", ids).orderBy("t.position").execute();
    const foods = await db.selectFrom("food_types").select(["id", "name_bs", "name_en", "hint_bs", "hint_en", "art", "arts"]).where("active", "=", true).orderBy("position").execute();
    const cuisines = await db.selectFrom("branch_cuisines as b").innerJoin("cuisine_types as c", "c.id", "b.cuisine_id").select(["b.branch_id", "c.id", "c.name_bs", "c.name_en", "c.position"]).where("b.branch_id", "in", ids).orderBy("c.position").execute();
    const ticked = await db.selectFrom("branch_foods").select(["branch_id", "food_id"]).where("branch_id", "in", ids).execute();
    const hours = await db.selectFrom("opening_hours")
      .select(["branch_id", "weekday", sql<string>`to_char(opens, 'HH24:MI')`.as("opens"), sql<string>`to_char(closes, 'HH24:MI')`.as("closes")]).where("branch_id", "in", ids).execute();
    const closed = await db.selectFrom("closed_days").select(["branch_id", sql<string>`day::text`.as("day")])
      .where("branch_id", "in", ids).where("day", ">=", sql<string>`current_date - 1`).execute();

    const areas = await readAreas(db, ids), ratings = await readRatings(db, ids), codes = await readShownCodes(db, ids), programs = await readPrograms(db, ids), ads = await readShownAds(db);
    const text = sql<boolean>`${f.q !== ""} and strpos(${plainSql("name_bs")} || ' ' || ${plainSql("name_en")} || ' ' || ${plainSql("description_bs")} || ' ' || ${plainSql("description_en")}, ${f.q}) > 0`;
    const menu = (await db.selectFrom("dishes").select(["id", "branch_id", "name_bs", "name_en", "price", "old_price", "labels", "art", "food_id", "food_auto", "available", "weekdays", text.as("hit")])
      .where("branch_id", "in", ids)
      .where(sql<boolean>`(weekdays is null or ${localTime(new Date()).weekday}::integer = any (weekdays))`) // the daily offer only on its days
      .orderBy("position").execute()).map((d) => ({ ...d, foods: foodsOf(d, foods) }));

    const dishes = menu.filter((d) => d.available);

    const of = <T extends { branch_id: string }>(rows: T[], id: string) => rows.filter((x) => x.branch_id === id);
    const all = list.map((s) => {
     const offers = of(services, s.id).map((x) => x.service), area = areas.get(s.id)!, rides = delivers(offers, area), at = currentIn(addresses, s.city_id)?.at;
     return {
      ...s, loyalty: isOn(programs.get(s.id), offers), rating: ratings.get(s.id) ?? NO_RATING, ride: rides ? rideFrom(area, s.prep_minutes, at) : null, km: driveTo(area.shop, at ?? null)?.km ?? null, cuisines: of(cuisines, s.id), ads: ads.get(s.id) ?? {}, deal: bestDeals(of(dishes, s.id).filter((d) => !d.weekdays))[0] ?? null, code: (codes.get(s.id) ?? []).find((c) => c.deal.place !== "venue")?.deal ?? null, insideCode: (codes.get(s.id) ?? []).find((c) => c.deal.place === "venue")?.deal ?? null, promo: of(dishes, s.id).some((d) => d.old_price) || (codes.get(s.id) ?? []).some((c) => c.deal.place !== "venue"),
      foods: foods.filter((f) => of(ticked, s.id).some((x) => x.food_id === f.id) || of(dishes, s.id).some((d) => d.foods.includes(f.id))),
      price: priceRange(of(menu, s.id).filter((d) => !d.weekdays).map((d) => ({ price: d.price, main: (d.food_auto || d.food_id !== null) && !d.foods.includes("coffee_drinks") }))),
      types: of(types, s.id), services: rides ? offers : offers.filter((x) => x !== "delivery"), hours: of(hours, s.id), closedDays: of(closed, s.id).map((x) => x.day),
     };
    });
    // Diet and food have to fit the same dish: "vegan" and "pizza" mean a vegan pizza.
    const now = new Date();
    const search = (g: Find) => findShops(all, dishes.filter((d) => (g.q || g.diets.length || g.foods.length) && g.diets.every((x) => suits(d.labels, x)) && (!g.foods.length || d.foods.some((x) => g.foods.includes(x)))), g, now);
    /** What still leads to a shop, and what is chosen, so that it can be switched off. */
    const offered = <T extends { id: string }>(row: "types" | "foods" | "cuisines", choices: T[]) => {
      const leads = (id: string) => search({ ...f, [row]: [id] }).length > 0;
      return choices.filter((x) => f[row].includes(x.id) || leads(x.id)).map((x) => ({ ...x, on: f[row].includes(x.id) }));
    };
    const unique = <T extends { id: string; position: number }>(rows: T[]) => [...new Map(rows.map((x) => [x.id, x])).values()].sort((a, b) => a.position - b.position);
    return { find: f, off, shops: search(f), towns, types: offered("types", unique(types)), foods: offered("foods", foods), cuisines: off.includes("cuisine") ? [] : offered("cuisines", unique(cuisines)), services: SERVICES.filter((k) => all.some((s) => s.services.includes(k))) };
  });
