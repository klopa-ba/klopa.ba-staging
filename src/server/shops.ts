import "server-only";
import { sql } from "kysely";
import { findShops, type Find } from "@/core/find";
import { localTime } from "@/core/hours";
import { SERVICES } from "@/core/shop";
import { asVisitor } from "@/db";

/** The same as `plain` in src/core/menu.ts, but inside PostgreSQL. */
const plainSql = (column: string) => sql`translate(lower(${sql.ref(column)}), 'čćšžđáàâäéèêëíìîïóòôöúùûü', 'ccszdaaaaeeeeiiiioooouuuu')`;

/** Shops on the marketplace that fit the search, and the choices that lead to a shop. Shops that open only by their link are left out. */
export const searchShops = (f: Find) =>
  asVisitor(async (db) => {
    const list = await db
      .selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").leftJoin("photos as p", (j) => j.onRef("p.branch_id", "=", "b.id").on("p.dish_id", "is", null))
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.logo_text", "b.color", "b.city_id", "c.name as city", "p.id as cover"])
      .where("b.listed", "=", true).orderBy("c.position").orderBy("b.name").execute();
    const ids = list.map((s) => s.id);
    if (!ids.length) return { shops: [], towns: [], types: [], services: [] };

    const services = await db.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", ids).execute();
    const types = await db.selectFrom("branch_types as b").innerJoin("business_types as t", "t.id", "b.type_id")
      .select(["b.branch_id", "t.id", "t.name_bs", "t.name_en"]).where("b.branch_id", "in", ids).orderBy("t.position").execute();
    const hours = await db.selectFrom("opening_hours")
      .select(["branch_id", "weekday", sql<string>`to_char(opens, 'HH24:MI')`.as("opens"), sql<string>`to_char(closes, 'HH24:MI')`.as("closes")]).where("branch_id", "in", ids).execute();
    const closed = await db.selectFrom("closed_days").select(["branch_id", sql<string>`day::text`.as("day")])
      .where("branch_id", "in", ids).where("day", ">=", sql<string>`current_date - 1`).execute();

    const text = sql<boolean>`${f.q !== ""} and strpos(${plainSql("name_bs")} || ' ' || ${plainSql("name_en")} || ' ' || ${plainSql("description_bs")} || ' ' || ${plainSql("description_en")}, ${f.q}) > 0`;
    const dishes = !f.q && !f.diets.length ? [] : await db.selectFrom("dishes").select(["id", "branch_id", "name_bs", "name_en", "price", text.as("hit")])
      .where("branch_id", "in", ids).where("available", "=", true)
      .where(sql<boolean>`(weekdays is null or ${localTime(new Date()).weekday}::integer = any (weekdays))`) // the daily offer only on its days
      .where(sql<boolean>`labels @> ${sql.val(`{${f.diets.join(",")}}`)}::text[]`)
      .$if(!f.diets.length, (q) => q.where(text)).orderBy("position").execute();

    const of = <T extends { branch_id: string }>(rows: T[], id: string) => rows.filter((x) => x.branch_id === id);
    const all = list.map((s) => ({
      ...s, types: of(types, s.id), services: of(services, s.id).map((x) => x.service), hours: of(hours, s.id), closedDays: of(closed, s.id).map((x) => x.day),
    }));
    const near = all.filter((s) => !f.town || s.city_id === f.town), unique = <T extends { id: string }>(x: T[]) => [...new Map(x.map((y) => [y.id, y])).values()];
    return {
      shops: findShops(all, dishes, f, new Date()),
      towns: unique(all.map((s) => ({ id: s.city_id, name: s.city }))),
      types: unique(near.flatMap((s) => s.types)),
      services: SERVICES.filter((k) => near.some((s) => s.services.includes(k))),
    };
  });
