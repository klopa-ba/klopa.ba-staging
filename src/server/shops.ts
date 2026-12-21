import "server-only";
import { sql } from "kysely";
import { findShops, foodsOf, type Find } from "@/core/find";
import { localTime } from "@/core/hours";
import { SERVICES } from "@/core/shop";
import { asVisitor } from "@/db";

/** The same as `plain` in src/core/menu.ts, but inside PostgreSQL. */
const plainSql = (column: string) => sql`translate(lower(${sql.ref(column)}), 'čćšžđáàâäéèêëíìîïóòôöúùûü', 'ccszdaaaaeeeeiiiioooouuuu')`;

/** Shops on the marketplace that fit the search, and the choices that lead to a shop. Shops that open only by their link are left out. */
export const searchShops = (wanted: Find) =>
  asVisitor(async (db) => {
    // A filter that Admin switched off does not count, also when it is still in a shared web address.
    const { filters_off: off } = await db.selectFrom("platform_settings").select("filters_off").executeTakeFirstOrThrow();
    const f = { ...wanted, open: wanted.open && !off.includes("open"), diets: wanted.diets.filter((d) => !off.includes(d)) };
    const list = await db
      .selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").leftJoin("photos as p", (j) => j.onRef("p.branch_id", "=", "b.id").on("p.dish_id", "is", null))
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.logo_text", "b.color", "b.cover_color", "b.art", "b.city_id", "c.name as city", "p.id as cover"])
      .where("b.listed", "=", true).where("c.active", "=", true).orderBy("c.position").orderBy("b.name").execute();
    const ids = list.map((s) => s.id), towns = await db.selectFrom("cities").select(["id", "name"]).where("active", "=", true).orderBy("position").execute();
    if (!ids.length) return { find: f, off, shops: [], towns, types: [], foods: [], services: [] };

    const services = await db.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", ids).execute();
    const types = await db.selectFrom("branch_types as b").innerJoin("business_types as t", "t.id", "b.type_id")
      .select(["b.branch_id", "t.id", "t.name_bs", "t.name_en", "t.many_bs", "t.many_en", "t.art", "t.position"]).where("b.branch_id", "in", ids).orderBy("t.position").execute();
    const foods = await db.selectFrom("food_types").select(["id", "name_bs", "name_en", "hint_bs", "hint_en", "art", "arts"]).where("active", "=", true).orderBy("position").execute();
    const hours = await db.selectFrom("opening_hours")
      .select(["branch_id", "weekday", sql<string>`to_char(opens, 'HH24:MI')`.as("opens"), sql<string>`to_char(closes, 'HH24:MI')`.as("closes")]).where("branch_id", "in", ids).execute();
    const closed = await db.selectFrom("closed_days").select(["branch_id", sql<string>`day::text`.as("day")])
      .where("branch_id", "in", ids).where("day", ">=", sql<string>`current_date - 1`).execute();

    const text = sql<boolean>`${f.q !== ""} and strpos(${plainSql("name_bs")} || ' ' || ${plainSql("name_en")} || ' ' || ${plainSql("description_bs")} || ' ' || ${plainSql("description_en")}, ${f.q}) > 0`;
    const dishes = (await db.selectFrom("dishes").select(["id", "branch_id", "name_bs", "name_en", "price", "labels", "art", "food_id", "food_auto", text.as("hit")])
      .where("branch_id", "in", ids).where("available", "=", true)
      .where(sql<boolean>`(weekdays is null or ${localTime(new Date()).weekday}::integer = any (weekdays))`) // the daily offer only on its days
      .orderBy("position").execute()).map((d) => ({ ...d, foods: foodsOf(d, foods) }));

    const of = <T extends { branch_id: string }>(rows: T[], id: string) => rows.filter((x) => x.branch_id === id);
    const all = list.map((s) => ({
      ...s, types: of(types, s.id), services: of(services, s.id).map((x) => x.service), hours: of(hours, s.id), closedDays: of(closed, s.id).map((x) => x.day),
    }));
    // Diet and food have to fit the same dish: "vegan" and "pizza" mean a vegan pizza.
    const now = new Date();
    const search = (g: Find) => findShops(all, dishes.filter((d) => (g.q || g.diets.length || g.foods.length) && g.diets.every((x) => d.labels.includes(x)) && (!g.foods.length || d.foods.some((x) => g.foods.includes(x)))), g, now);
    /** What still leads to a shop, and what is chosen, so that it can be switched off. */
    const offered = <T extends { id: string }>(row: "types" | "foods", choices: T[]) => {
      const other = search({ ...f, [row]: [] }).map((s) => s.id);
      const leads = (id: string) => (row === "types" ? types.some((x) => x.id === id && other.includes(x.branch_id)) : search({ ...f, foods: [id] }).length > 0);
      return choices.filter((x) => f[row].includes(x.id) || leads(x.id)).map((x) => ({ ...x, on: f[row].includes(x.id) }));
    };
    const unique = [...new Map(types.map((x) => [x.id, x])).values()].sort((a, b) => a.position - b.position);
    return { find: f, off, shops: search(f), towns, types: offered("types", unique), foods: offered("foods", foods), services: SERVICES.filter((k) => all.some((s) => s.services.includes(k))) };
  });
