import "server-only";
import { sql, type Transaction } from "kysely";
import type { z } from "zod";
import type { Allergen, Label } from "@/core/menu";
import type { category, dish } from "@/core/menu-input";
import { asMember, asVisitor } from "@/db";
import type { Database } from "@/db/types";
import { NotAllowed, writeLog } from "./accounts";

type Tx = Transaction<Database>;

/** Categories with their dishes, in the order that the shop chose. The caller decides with whose rights. */
async function readMenu(db: Tx, branch: string) {
  const categories = await db.selectFrom("menu_categories").select(["id", "name_bs", "name_en"]).where("branch_id", "=", branch).orderBy("position").orderBy("id").execute();
  const dishes = await db.selectFrom("dishes as d").leftJoin("photos as p", "p.dish_id", "d.id")
    .select(["d.id", "d.category_id", "d.name_bs", "d.name_en", "d.description_bs", "d.description_en", "d.price", "d.available", "d.recommended", "d.allergens", "d.labels", "p.id as photo"])
    .where("d.branch_id", "=", branch).orderBy("d.position").orderBy("d.created_at").execute();
  return categories.map((c) => ({
    ...c,
    dishes: dishes.filter((d) => d.category_id === c.id).map((d) => ({ ...d, allergens: d.allergens as Allergen[], labels: d.labels as Label[] })),
  }));
}
export type Menu = Awaited<ReturnType<typeof readMenu>>;
export type Dish = Menu[number]["dishes"][number];

export async function readHours(db: Tx, branch: string) {
  const hours = await db.selectFrom("opening_hours")
    .select(["weekday", sql<string>`to_char(opens, 'HH24:MI')`.as("opens"), sql<string>`to_char(closes, 'HH24:MI')`.as("closes")]).where("branch_id", "=", branch).execute();
  const closedDays = await db.selectFrom("closed_days").select([sql<string>`day::text`.as("day"), "label"])
    .where("branch_id", "=", branch).where("day", ">=", sql<string>`current_date - 1`).orderBy("day").execute();
  return { hours, closedDays };
}

export const readCover = async (db: Tx, branch: string) =>
  (await db.selectFrom("photos").select("id").where("branch_id", "=", branch).where("dish_id", "is", null).executeTakeFirst())?.id ?? null;
export const getCover = (me: string, branch: string) => asMember(me, (db) => readCover(db, branch));

/** Everything that a guest may see of one shop. Null when it is not active or does not exist. */
export const getPublicShop = (slug: string) =>
  asVisitor(async (db) => {
    const shop = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id")
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.phone", "b.logo_text", "b.color", "c.name as city"])
      .where("b.slug", "=", slug).executeTakeFirst();
    return shop ? { ...shop, ...(await readHours(db, shop.id)), cover: await readCover(db, shop.id), menu: await readMenu(db, shop.id) } : null;
  });

export const getMenu = (me: string, branch: string) => asMember(me, (db) => readMenu(db, branch));
export const getHours = (me: string, branch: string) => asMember(me, (db) => readHours(db, branch));

/** Writes a line in the activity of the shop's business. Fails for a shop that this person does not see. */
export async function logForShop(tx: Tx, me: string, branch: string, action: string, about: string) {
  const shop = await tx.selectFrom("branches").select(["business_id", "name"]).where("id", "=", branch).executeTakeFirst();
  if (!shop) throw new NotAllowed();
  await writeLog(tx, me, shop.business_id, action, { about: about ? `${about} (${shop.name})` : shop.name });
}

/** The next free place at the end of a list. */
const last = async (tx: Tx, table: "menu_categories" | "dishes", branch: string) =>
  ((await tx.selectFrom(table).select((e) => e.fn.max("position").as("n")).where("branch_id", "=", branch).executeTakeFirst())?.n ?? 0) + 1;

export const saveCategory = (me: string, c: z.output<typeof category>) =>
  asMember(me, async (tx) => {
    const values = { name_bs: c.name, name_en: c.name_en };
    if (!c.id) await tx.insertInto("menu_categories").values({ ...values, branch_id: c.branch, position: await last(tx, "menu_categories", c.branch) }).execute();
    else {
      const done = await tx.updateTable("menu_categories").set(values).where("id", "=", c.id).where("branch_id", "=", c.branch).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
  });

/** Moves a category one place up or down. */
export const moveCategory = (me: string, a: { branch: string; id: string; step: number }) =>
  asMember(me, async (tx) => {
    const order = (await tx.selectFrom("menu_categories").select("id").where("branch_id", "=", a.branch).orderBy("position").orderBy("id").execute()).map((c) => c.id);
    const from = order.indexOf(a.id), to = from + a.step;
    if (from < 0 || !order[to]) return;
    [order[from], order[to]] = [order[to], order[from]];
    for (const [position, id] of order.entries()) {
      const done = await tx.updateTable("menu_categories").set({ position: position + 1 }).where("id", "=", id).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
  });

/** Only an empty category can be deleted. PostgreSQL refuses the others. */
export const deleteCategory = (me: string, a: { branch: string; id: string }) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("menu_categories").where("id", "=", a.id).where("branch_id", "=", a.branch).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
  });

export const saveDish = (me: string, d: z.output<typeof dish>) =>
  asMember(me, async (tx) => {
    const values = {
      category_id: d.category, name_bs: d.name, name_en: d.name_en, description_bs: d.description_bs, description_en: d.description_en,
      price: d.price, recommended: d.recommended, allergens: d.allergens as string[], labels: d.labels as string[], updated_at: new Date(),
    };
    if (!d.id) await tx.insertInto("dishes").values({ ...values, branch_id: d.branch, position: await last(tx, "dishes", d.branch) }).execute();
    else {
      const done = await tx.updateTable("dishes").set(values).where("id", "=", d.id).where("branch_id", "=", d.branch).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
    await logForShop(tx, me, d.branch, d.id ? "dish_changed" : "dish_added", d.name);
  });

export const deleteDish = (me: string, a: { branch: string; id: string }) =>
  asMember(me, async (tx) => {
    const gone = await tx.deleteFrom("dishes").where("id", "=", a.id).where("branch_id", "=", a.branch).returning("name_bs").executeTakeFirst();
    if (!gone) throw new NotAllowed();
    await logForShop(tx, me, a.branch, "dish_deleted", gone.name_bs);
  });

/** Everybody who works in the shop may do this. */
export const setAvailable = (me: string, a: { id: string; available: boolean }) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ ok: boolean }>`select private.set_dish_available(${a.id}, ${a.available}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
  });
