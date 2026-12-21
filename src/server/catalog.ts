import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { newKey, type ListKind, type listEntry, type listItem, type listMove, type listSwitch } from "@/core/admin-input";
import { foodsOf } from "@/core/find";
import { plain } from "@/core/menu";
import { asMember } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import type { Tx } from "./menu";

/* Towns, business types, food groups and cuisines. PostgreSQL lets only Admin change them. */

const TABLE = { cities: "cities", types: "business_types", foods: "food_types", cuisines: "cuisine_types" } as const;

/** The lists, each entry with the number of shops that use it. */
export const readCatalog = (me: string) =>
  asMember(me, async (db) => {
    const cities = await db.selectFrom("cities").selectAll().orderBy("position").orderBy("name").execute();
    const types = await db.selectFrom("business_types").selectAll().orderBy("position").orderBy("id").execute();
    const foods = await db.selectFrom("food_types").selectAll().orderBy("position").orderBy("id").execute();
    const cuisines = await db.selectFrom("cuisine_types").selectAll().orderBy("position").orderBy("id").execute(), cuisinesOf = await db.selectFrom("branch_cuisines").select("cuisine_id").execute();
    const shops = await db.selectFrom("branches").select("city_id").execute(), typesOf = await db.selectFrom("branch_types").select("type_id").execute();
    const dishes = await db.selectFrom("dishes").select(["branch_id", "art", "food_id", "food_auto"]).distinct().where("draft", "=", false).execute();
    const has = new Map<string, Set<string>>();
    const add = (food: string, shop: string) => has.set(food, (has.get(food) ?? new Set()).add(shop));
    for (const d of dishes) for (const f of foodsOf(d, foods)) add(f, d.branch_id);
    for (const x of await db.selectFrom("branch_foods").selectAll().execute()) add(x.food_id, x.branch_id);
    return {
      cities: cities.map((c) => ({ ...c, used: shops.filter((s) => s.city_id === c.id).length })),
      types: types.map((x) => ({ ...x, used: typesOf.filter((y) => y.type_id === x.id).length })),
      foods: foods.map((f) => ({ ...f, used: has.get(f.id)?.size ?? 0 })),
      cuisines: cuisines.map((x) => ({ ...x, used: cuisinesOf.filter((y) => y.cuisine_id === x.id).length })),
    };
  });
export type Catalog = Awaited<ReturnType<typeof readCatalog>>;

const rows = (tx: Tx, kind: ListKind): Promise<{ id: string; name: string; position: number }[]> =>
  kind === "cities" ? tx.selectFrom("cities").select(["id", "name", "position"]).execute() : tx.selectFrom(TABLE[kind]).select(["id", "name_bs as name", "position"]).orderBy("position").orderBy("id").execute();
const log = (tx: Tx, me: string, what: string, about: string) => writeLog(tx, me, null, what, { about });

export const saveEntry = (me: string, x: z.output<typeof listItem>) =>
  asMember(me, async (tx) => {
    const list = await rows(tx, x.kind), position = Math.max(0, ...list.map((r) => r.position)) + 1;
    if (x.id && !list.some((r) => r.id === x.id)) throw new NotAllowed();
    if (list.some((r) => r.id !== x.id && plain(r.name) === plain(x.name))) throw new Refused("error.taken");
    const fresh = { id: newKey(x.kind === "cities" ? x.name : x.name_en || x.name, list.map((r) => r.id)), position };
    let changed = 1n;
    if (x.kind === "cities") {
      const values = { name: x.name };
      if (x.id) changed = (await tx.updateTable("cities").set(values).where("id", "=", x.id).executeTakeFirst()).numUpdatedRows;
      else await tx.insertInto("cities").values({ ...fresh, ...values }).execute();
    } else if (x.kind === "types") {
      const values = { name_bs: x.name, name_en: x.name_en, many_bs: x.many_bs, many_en: x.many_en, art: x.art, foods: x.all ? ["*"] : x.foods };
      if (x.id) changed = (await tx.updateTable("business_types").set(values).where("id", "=", x.id).executeTakeFirst()).numUpdatedRows;
      else await tx.insertInto("business_types").values({ ...fresh, ...values }).execute();
    } else if (x.kind === "cuisines") {
      const values = { name_bs: x.name, name_en: x.name_en };
      if (x.id) changed = (await tx.updateTable("cuisine_types").set(values).where("id", "=", x.id).executeTakeFirst()).numUpdatedRows;
      else await tx.insertInto("cuisine_types").values({ ...fresh, ...values }).execute();
    } else {
      const values = { name_bs: x.name, name_en: x.name_en, hint_bs: x.hint_bs, hint_en: x.hint_en, art: x.art };
      if (x.id) changed = (await tx.updateTable("food_types").set(values).where("id", "=", x.id).executeTakeFirst()).numUpdatedRows;
      else await tx.insertInto("food_types").values({ ...fresh, ...values, arts: [`${x.art.split(":")[0]}*`] }).execute();
    }
    if (!changed) throw new NotAllowed();
    await log(tx, me, x.id ? "list_changed" : "list_added", x.name);
  });

/** A hidden entry is not offered any more. Shops and dishes that use it stay as they are. */
export const switchEntry = (me: string, x: z.output<typeof listSwitch>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable(TABLE[x.kind]).set({ active: x.on }).where("id", "=", x.id).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await log(tx, me, x.on ? "list_shown" : "list_hidden", (await rows(tx, x.kind)).find((r) => r.id === x.id)!.name);
  });

export const moveEntry = (me: string, x: z.output<typeof listMove>) =>
  asMember(me, async (tx) => {
    const order = (await rows(tx, x.kind)).map((r) => r.id), from = order.indexOf(x.id), to = from + x.step;
    if (from < 0 || !order[to]) return;
    [order[from], order[to]] = [order[to], order[from]];
    for (const [i, id] of order.entries()) {
      const done = await tx.updateTable(TABLE[x.kind]).set({ position: i + 1 }).where("id", "=", id).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
  });

/** PostgreSQL refuses a town or type that a shop uses. A food group is taken from the dishes first, which go back to "automatic". A cuisine is simply taken from its shops. */
export const deleteEntry = (me: string, x: z.output<typeof listEntry>) =>
  asMember(me, async (tx) => {
    const name = (await rows(tx, x.kind)).find((r) => r.id === x.id)?.name;
    if (!name) throw new NotAllowed();
    if (x.kind === "foods") {
      await tx.updateTable("dishes").set({ food_id: null, food_auto: true }).where("food_id", "=", x.id).execute();
      await tx.updateTable("business_types").set({ foods: sql<string[]>`array_remove(foods, ${x.id})` }).where(sql<boolean>`${x.id} = any (foods)`).execute();
    }
    try {
      const done = await tx.deleteFrom(TABLE[x.kind]).where("id", "=", x.id).executeTakeFirst();
      if (!done.numDeletedRows) throw new NotAllowed();
    } catch (error) {
      if ((error as { code?: string }).code === "23503") throw new Refused("cat.inUse");
      throw error;
    }
    await log(tx, me, "list_deleted", name);
  });
