import "server-only";
import { randomUUID } from "node:crypto";
import { sql, type Transaction } from "kysely";
import type { z } from "zod";
import { inMenuLang, isMenuLang } from "@/core/languages";
import type { Allergen, Label } from "@/core/menu";
import type { category, dailyDish, dish, optionGroup } from "@/core/menu-input";
import type { Choice, Group, Named, Part } from "@/core/orders";
import { asMember, asVisitor } from "@/db";
import type { Database } from "@/db/types";
import { withAlert } from "./alerts";
import { checkTexts, watchOldPrice } from "./guard";
import { readShownAds } from "./marketing";
import { NotAllowed, writeLog } from "./accounts";
import { readArea } from "./delivery";

export type Tx = Transaction<Database>;

/** Dishes with their photo. A copy in a draft shows the photo and "sold out" of the dish that guests see now. */
const dishRows = (db: Tx, branch: string) =>
  db.selectFrom("dishes as d").leftJoin("dishes as o", "o.id", "d.original_id").leftJoin("photos as p", (j) => j.on(sql<boolean>`p.dish_id = coalesce(d.original_id, d.id)`))
    .select(["d.id", "d.original_id", "d.category_id", "d.name_bs", "d.name_en", "d.description_bs", "d.description_en", "d.price", "d.old_price", "d.recommended",
      "d.highlight_bs", "d.highlight_en", "d.weekdays", "d.allergens", "d.labels", "d.art", "d.food_id", "d.food_auto", "d.translations", "d.groups", "d.parts", "p.id as photo", sql<boolean>`coalesce(o.available, d.available)`.as("available")])
    .where("d.branch_id", "=", branch).orderBy("d.position").orderBy("d.created_at").orderBy("d.id");
type Row = Awaited<ReturnType<ReturnType<typeof dishRows>["execute"]>>[number];
const known = (d: Row) => ({ ...d, allergens: d.allergens as Allergen[], labels: d.labels as Label[], parts: d.parts as Part[] });
export type Dish = ReturnType<typeof known>;

/** Categories with their dishes, in the order that the shop chose. The caller decides with whose rights. */
async function readMenu(db: Tx, branch: string, draft = false) {
  const categories = await db.selectFrom("menu_categories").select(["id", "name_bs", "name_en", "translations"]).where("branch_id", "=", branch).where("draft", "=", draft).orderBy("position").orderBy("id").execute();
  const dishes = (await dishRows(db, branch).where("d.draft", "=", draft).where("d.weekdays", "is", null).execute()).map(known);
  return categories.map((c) => ({ ...c, dishes: dishes.filter((d) => d.category_id === c.id) }));
}
/** Sizes, extras and other options that dishes can have. */
export const readGroups = async (db: Tx, branch: string, draft = false): Promise<Group[]> =>
  (await db.selectFrom("option_groups").select(["id", "name_bs", "name_en", "kind", "choices", "translations"]).where("branch_id", "=", branch).where("draft", "=", draft).orderBy("position").orderBy("id").execute())
    .map((g) => ({ ...g, kind: g.kind as Group["kind"], choices: g.choices as Choice[] }));
/** The daily offer of the whole week. */
const readDaily = async (db: Tx, branch: string) => (await dishRows(db, branch).where("d.weekdays", "is not", null).execute()).map(known);

export type Menu = Awaited<ReturnType<typeof readMenu>>;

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

/** Everything that a guest may see of one shop. Null when it is not active or does not exist. `chosen` is German or Turkish, and counts only when the shop has it. */
export const getPublicShop = (slug: string, chosen?: string) =>
  asVisitor(async (db) => {
    const shop = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id")
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.phone", "b.instagram", "b.facebook", "b.logo_text", "b.color", "b.cover_color", "b.art", "b.listed", "b.languages", "b.accepting", "b.paused", "b.prep_minutes", "b.city_id", "c.name as city"])
      .where("b.slug", "=", slug).executeTakeFirst();
    if (!shop) return null;
    const translated = (await sql<{ ok: boolean }>`select private.has_function(${shop.id}, 'languages') as ok`.execute(db)).rows[0].ok; // guests see the languages only while the shop has them
    const languages = translated ? shop.languages.filter(isMenuLang) : [], menuLang = languages.find((l) => l === chosen) ?? null, words = (d: Dish) => ({ ...inMenuLang(d, menuLang), parts: d.parts.map((p) => inMenuLang(p, menuLang)) });
    const menu = (await readMenu(db, shop.id)).map((c) => ({ ...inMenuLang(c, menuLang), dishes: c.dishes.map(words) })), daily = (await readDaily(db, shop.id)).map(words), groups = (await readGroups(db, shop.id)).map((g) => ({ ...inMenuLang(g, menuLang), choices: g.choices.map((c) => inMenuLang(c, menuLang)) }));
    const services = (await db.selectFrom("branch_services").select("service").where("branch_id", "=", shop.id).execute()).map((s) => s.service);
    return { ...shop, services, ...(await readHours(db, shop.id)), cover: await readCover(db, shop.id), featured: Boolean((await readShownAds(db)).get(shop.id)?.featured), languages, menuLang, menu, daily, groups, area: await readArea(db, shop.id) };
  });

export const getMenu = (me: string, branch: string) => asMember(me, (db) => readMenu(db, branch));
export const getGroups = (me: string, branch: string) => asMember(me, (db) => readGroups(db, branch));
export const getDaily = (me: string, branch: string) => asMember(me, (db) => readDaily(db, branch));

export const hasDraft = async (db: Tx, branch: string) => Boolean(await db.selectFrom("menu_drafts").select("branch_id").where("branch_id", "=", branch).executeTakeFirst());
/** The menu that the owner or manager changes now: the draft while there is one, otherwise the one that guests see. */
export const getEditedMenu = (me: string, branch: string) =>
  asMember(me, async (db) => { const draft = await hasDraft(db, branch);
    const previous = await db.selectFrom("menu_versions").select("saved_at").where("branch_id", "=", branch).executeTakeFirst();
    return { draft, previous: previous?.saved_at ?? null, menu: await readMenu(db, branch, draft), groups: await readGroups(db, branch, draft) };
  });

/** The highest old price that each dish may show: its lowest regular price of the last 30 days. */
export const oldPriceLimits = (me: string, branch: string) =>
  asMember(me, async (db) => Object.fromEntries((await db.selectFrom("dish_prices as p").innerJoin("dishes as d", "d.id", "p.dish_id").where("d.branch_id", "=", branch)
    .select((e) => ["p.dish_id", e.fn.min("p.price").as("n")]).where((e) => e.or([e("p.until", "is", null), e("p.until", ">", sql<Date>`now() - interval '30 days'`)]))
    .groupBy("p.dish_id").execute()).map((r) => [r.dish_id, r.n])) as Record<string, number>);
export const getHours = (me: string, branch: string) => asMember(me, (db) => readHours(db, branch));

/** Writes a line in the activity of the shop's business. Fails for a shop that this person does not see. */
export async function logForShop(tx: Tx, me: string, branch: string, action: string, about: string) {
  const shop = await tx.selectFrom("branches").select(["business_id", "name"]).where("id", "=", branch).executeTakeFirst();
  if (!shop) throw new NotAllowed();
  await writeLog(tx, me, shop.business_id, action, { about: about ? `${about} (${shop.name})` : shop.name }, branch);
}

/** The next free place at the end of a list. */
const last = async (tx: Tx, table: "menu_categories" | "dishes" | "option_groups", branch: string) =>
  ((await tx.selectFrom(table).select((e) => e.fn.max("position").as("n")).where("branch_id", "=", branch).executeTakeFirst())?.n ?? 0) + 1;

/* While there is a draft, every change below goes into the draft. A page that was opened before that gets "not allowed". */

export const saveCategory = (me: string, c: z.output<typeof category>) =>
  asMember(me, async (tx) => {
    const values = { name_bs: c.name, name_en: c.name_en }, draft = await hasDraft(tx, c.branch);
    if (!c.id) await tx.insertInto("menu_categories").values({ ...values, draft, branch_id: c.branch, position: await last(tx, "menu_categories", c.branch) }).execute();
    else {
      const done = await tx.updateTable("menu_categories").set(values).where("id", "=", c.id).where("branch_id", "=", c.branch).where("draft", "=", draft).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
  });

/** Moves a category one place up or down. */
export const moveCategory = (me: string, a: { branch: string; id: string; step: number }) =>
  asMember(me, async (tx) => {
    const order = (await tx.selectFrom("menu_categories").select("id").where("branch_id", "=", a.branch).where("draft", "=", await hasDraft(tx, a.branch)).orderBy("position").orderBy("id").execute()).map((c) => c.id);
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
    const done = await tx.deleteFrom("menu_categories").where("id", "=", a.id).where("branch_id", "=", a.branch).where("draft", "=", await hasDraft(tx, a.branch)).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
  });

/** Gives everything in the list a key. What was there before keeps its key and translation, so open carts and old choices stay right. */
const withIds = <T extends Named>(list: T[], old: (Named & { id: string })[]) =>
  list.map((x) => { const same = old.find((o) => o.name_bs === x.name_bs); return { ...x, id: same?.id ?? randomUUID(), ...(same?.translations ? { translations: same.translations } : {}) }; });

export const saveGroup = (me: string, g: z.output<typeof optionGroup>) =>
  asMember(me, async (tx) => {
    const draft = await hasDraft(tx, g.branch), old = g.id ? (await readGroups(tx, g.branch, draft)).find((x) => x.id === g.id) : undefined;
    if (g.id && !old) throw new NotAllowed();
    const values = { name_bs: g.name, name_en: g.name_en, kind: g.kind, choices: JSON.stringify(withIds(g.choices, old?.choices ?? [])) };
    if (!old) await tx.insertInto("option_groups").values({ ...values, draft, branch_id: g.branch, position: await last(tx, "option_groups", g.branch) }).execute();
    else if (!(await tx.updateTable("option_groups").set(values).where("id", "=", old.id).executeTakeFirst()).numUpdatedRows) throw new NotAllowed();
    if (!draft) await logForShop(tx, me, g.branch, "options_changed", g.name);
  });

/** The group also leaves all dishes that have it. */
export const deleteGroup = (me: string, a: { branch: string; id: string }) =>
  asMember(me, async (tx) => {
    const draft = await hasDraft(tx, a.branch), gone = await tx.deleteFrom("option_groups").where("id", "=", a.id).where("branch_id", "=", a.branch).where("draft", "=", draft).returning("name_bs").executeTakeFirst();
    if (!gone) throw new NotAllowed();
    await tx.updateTable("dishes").set({ groups: sql<string[]>`array_remove(groups, ${a.id}::uuid)` }).where("branch_id", "=", a.branch).where(sql<boolean>`${a.id}::uuid = any (groups)`).execute();
    if (!draft) await logForShop(tx, me, a.branch, "options_changed", gone.name_bs);
  });

/** Ingredients and options of a dish. Only groups of this shop, in the order of the shop. */
async function extras(tx: Tx, d: z.output<typeof dish> | z.output<typeof dailyDish>, draft: boolean) {
  const old = d.id ? await tx.selectFrom("dishes").select("parts").where("id", "=", d.id).where("branch_id", "=", d.branch).executeTakeFirst() : undefined;
  const parts = d.parts.map(({ name_bs, name_en }) => ({ name_bs, name_en }));
  return { groups: (await readGroups(tx, d.branch, draft)).map((g) => g.id).filter((id) => d.groups.includes(id)), parts: JSON.stringify(withIds(parts, (old?.parts ?? []) as Part[])) };
}

/** A new photo that came with the form, or the wish to delete the present one. */
export type DishPhoto = { photo?: { small: Buffer; large: Buffer }; no_photo?: boolean };

/** Photos are not part of a draft: they belong to the dish that guests see now. */
async function changePhoto(tx: Tx, branch: string, dish: string, { photo, no_photo }: DishPhoto) {
  if (!photo && !no_photo) return;
  await tx.deleteFrom("photos").where("branch_id", "=", branch).where("dish_id", "=", dish).execute();
  if (photo) await tx.insertInto("photos").values({ id: randomUUID(), branch_id: branch, dish_id: dish, ...photo }).execute();
}

/** What dishes of the menu and of the daily offer have in common. */
const common = (d: z.output<typeof dish> | z.output<typeof dailyDish>) => ({
  name_bs: d.name, name_en: d.name_en, description_bs: d.description_bs, description_en: d.description_en, price: d.price,
  highlight_bs: d.highlight, highlight_en: d.highlight_en, allergens: d.allergens as string[], labels: d.labels as string[], art: d.art, updated_at: new Date(),
});

type Written = { branch: string; name: string; name_en: string; description_bs: string; description_en: string; highlight: string; highlight_en: string };
const checkDish = (me: string, d: Written) => checkTexts(me, d.branch, "dish", [d.description_bs, d.description_en, d.highlight, d.highlight_en], [d.name, d.name_en]);
/** Returns how many favourites were told about a new discount. */
export async function saveDish(me: string, d: z.output<typeof dish> & DishPhoto) {
  await checkDish(me, d);
  return withAlert(me, d.branch, () => watchOldPrice(me, d.branch, d, () => writeDish(me, d)));
}
const writeDish = (me: string, d: z.output<typeof dish> & DishPhoto) =>
  asMember(me, async (tx) => {
    const draft = await hasDraft(tx, d.branch), values = { ...common(d), ...(await extras(tx, d, draft)), category_id: d.category, old_price: d.old_price, recommended: d.recommended, food_auto: d.food === "", food_id: d.food === "" || d.food === "-" ? null : d.food };
    if (!(await tx.selectFrom("menu_categories").select("id").where("id", "=", d.category).where("branch_id", "=", d.branch).where("draft", "=", draft).executeTakeFirst())) throw new NotAllowed();
    const saved = d.id
      ? await tx.updateTable("dishes").set(values).where("id", "=", d.id).where("branch_id", "=", d.branch).where("draft", "=", draft).where("weekdays", "is", null).returning(["id", "original_id"]).executeTakeFirst()
      : await tx.insertInto("dishes").values({ ...values, draft, branch_id: d.branch, position: await last(tx, "dishes", d.branch) }).returning(["id", "original_id"]).executeTakeFirst();
    if (!saved) throw new NotAllowed();
    await changePhoto(tx, d.branch, saved.original_id ?? saved.id, d);
    if (!draft) await logForShop(tx, me, d.branch, d.id ? "dish_changed" : "dish_added", d.name);
  });

/** The daily offer is never part of a draft. Guests see changes at once. */
export async function saveDaily(me: string, d: z.output<typeof dailyDish> & DishPhoto) {
  await checkDish(me, d);
  await writeDaily(me, d);
}
const writeDaily = (me: string, d: z.output<typeof dailyDish> & DishPhoto) =>
  asMember(me, async (tx) => {
    const values = { ...common(d), ...(await extras(tx, d, false)), weekdays: d.weekdays };
    const saved = d.id
      ? await tx.updateTable("dishes").set(values).where("id", "=", d.id).where("branch_id", "=", d.branch).where("weekdays", "is not", null).returning("id").executeTakeFirst()
      : await tx.insertInto("dishes").values({ ...values, branch_id: d.branch, position: await last(tx, "dishes", d.branch) }).returning("id").executeTakeFirst();
    if (!saved) throw new NotAllowed();
    await changePhoto(tx, d.branch, saved.id, d);
    await logForShop(tx, me, d.branch, d.id ? "dish_changed" : "dish_added", d.name);
  });

export const deleteDish = (me: string, a: { branch: string; id: string }) =>
  asMember(me, async (tx) => {
    const draft = await hasDraft(tx, a.branch);
    const gone = await tx.deleteFrom("dishes").where("id", "=", a.id).where("branch_id", "=", a.branch)
      .where((e) => e.or([e("draft", "=", draft), e("weekdays", "is not", null)])).returning(["name_bs", "weekdays"]).executeTakeFirst();
    if (!gone) throw new NotAllowed();
    if (!draft || gone.weekdays) await logForShop(tx, me, a.branch, "dish_deleted", gone.name_bs);
  });

/** The star in the menu editor. */
export const setRecommended = (me: string, a: { branch: string; id: string; recommended: boolean }) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("dishes").set({ recommended: a.recommended }).where("id", "=", a.id).where("branch_id", "=", a.branch)
      .where("draft", "=", await hasDraft(tx, a.branch)).where("weekdays", "is", null).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
  });

export const listFoods = (me: string) => asMember(me, (db) => db.selectFrom("food_types").select(["id", "name_bs", "name_en"]).where("active", "=", true).orderBy("position").execute());

/** Everybody who works in the shop may do this. */
export const setAvailable = (me: string, a: { id: string; available: boolean }) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ ok: boolean }>`select private.set_dish_available(${a.id}, ${a.available}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
  });
