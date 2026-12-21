import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { readFind } from "@/core/find";
import { localTime } from "@/core/hours";
import { dailyDish, dish } from "@/core/menu-input";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

vi.mock("server-only", () => ({}));
const { deleteDish, getDaily, getEditedMenu, getMenu, getPublicShop, oldPriceLimits, saveCategory, saveDaily, saveDish, setAvailable, setRecommended } = await import("@/server/menu");
const { discardDraft, publishDraft, restoreMenu, startDraft } = await import("@/server/menu-draft");
const { searchShops } = await import("@/server/shops");
const { NotAllowed } = await import("@/server/accounts");

const branch = "00000000-0000-4000-8000-000000000101", slug = "pizzeria-roma";
let db: PGlite, empty: Blob, owner: string, waiter: string, stranger: string;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
/** Every test starts with the same fresh menu. */
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  const id = async (name: string) => (await db.query<{ id: string }>("select id from users where username = $1", [name])).rows[0].id;
  [owner, waiter, stranger] = [await id("roma.vlasnik"), await id("roma.konobar"), await id("sonihan.vlasnik")];
}, 30_000);

type Form = Record<string, unknown>;
const FORM = { branch, name_en: "", description_bs: "", description_en: "", highlight: "", highlight_en: "", allergens: [], labels: [], old_price: "" };
const save = (change: Form) => saveDish(owner, dish.parse({ ...FORM, ...change }));
const guest = async () => (await getPublicShop(slug))!;
const guestDishes = async () => (await guest()).menu.flatMap((c) => c.dishes);
const edited = async () => (await getEditedMenu(owner, branch)).menu;
const first = async () => { const c = (await edited())[0], d = c.dishes[0]; return { id: d.id, category: c.id, name: d.name_bs, original: d.original_id }; };
const limitOf = async (id: string) => (await oldPriceLimits(owner, branch))[id];
const REFUSED = expect.objectContaining({ code: "KL030" });

describe("old price", () => {
  test("up to the regular price, never above", async () => {
    const { id, category, name } = await first();
    await save({ id, category, name, price: "10" });
    await db.query("update dish_prices set since = now() - interval '90 days', until = case when until is null then null else now() - interval '60 days' end");
    expect(await limitOf(id)).toBe(1000);
    await expect(save({ id, category, name, price: "8", old_price: "12" })).rejects.toEqual(REFUSED);
    await save({ id, category, name, price: "8", old_price: "10" });
    expect((await guestDishes()).find((d) => d.id === id)).toMatchObject({ price: 800, old_price: 1000 });
    expect(await limitOf(id)).toBe(1000); // the reduction itself does not lower it
  });
  test("raising the price first does not make a false reduction", async () => {
    const { id, category, name } = await first();
    await save({ id, category, name, price: "10" });
    await db.query("update dish_prices set since = now() - interval '90 days', until = case when until is null then null else now() - interval '60 days' end");
    await save({ id, category, name, price: "20" });
    await expect(save({ id, category, name, price: "10", old_price: "20" })).rejects.toEqual(REFUSED);
    await db.query("update dish_prices set until = now() - interval '31 days' where dish_id = $1 and price = 1000", [id]);
    await save({ id, category, name, price: "10", old_price: "20" }); // 20 was the regular price for more than 30 days
  });
  test("a new dish has none", async () => {
    const { category } = await first();
    await expect(save({ category, name: "Novo", price: "10", old_price: "15" })).rejects.toEqual(REFUSED);
  });
  test("must be higher than the price", () => {
    expect(dish.safeParse({ ...FORM, category: branch, name: "Jelo", price: "10", old_price: "10" }).error?.issues[0].path).toEqual(["old_price"]);
    expect(dish.safeParse({ ...FORM, category: branch, name: "Jelo", price: "10", old_price: "x" }).success).toBe(false);
  });
  test("the history is written only by PostgreSQL", async () => {
    await expect(db.transaction(async (tx) => { await tx.exec("set local role app_member"); await tx.query("update dish_prices set price = 9999"); })).rejects.toThrow(/permission denied/);
  });
});

describe("draft", () => {
  test("guests see nothing of it until it is published, then everything at once", async () => {
    const before = await guest(), old = before.menu[0].dishes;
    await startDraft(owner, { branch });
    expect((await edited()).map((c) => c.dishes.length)).toEqual(before.menu.map((c) => c.dishes.length));
    const menu = await edited(), [changed, removed] = menu[0].dishes;
    await save({ id: changed.id, category: menu[1].id, name: "Promijenjeno", price: "11" });
    await deleteDish(owner, { branch, id: removed.id });
    await saveCategory(owner, { branch, name: "Nova grupa", name_en: "" });
    const group = (await edited()).find((c) => c.name_bs === "Nova grupa")!;
    await save({ category: group.id, name: "Novo jelo", price: "5" });
    expect(await guest()).toEqual(before);
    expect((await getMenu(waiter, branch)).flatMap((c) => c.dishes).map((d) => d.name_bs)).not.toContain("Novo jelo");
    expect((await searchShops(readFind({ q: "novo jelo" }))).shops).toEqual([]);

    await publishDraft(owner, { branch });
    const after = await guest(), dishes = after.menu.flatMap((c) => c.dishes);
    expect(after.menu[1].dishes.find((d) => d.id === old[0].id)).toMatchObject({ name_bs: "Promijenjeno", price: 1100 }); // same id, so its photo and link stay
    expect(dishes.some((d) => d.id === old[1].id)).toBe(false);
    expect(after.menu.at(-1)).toMatchObject({ name_bs: "Nova grupa", dishes: [{ name_bs: "Novo jelo" }] });
    expect(dishes).toHaveLength(before.menu.flatMap((c) => c.dishes).length);
    expect((await db.query("select 1 from dishes where draft union all select 1 from menu_categories where draft union all select 1 from menu_drafts")).rows).toEqual([]);
  });
  test("the previous menu comes back as a draft, deleted dishes and categories too", async () => {
    await expect(restoreMenu(owner, { branch })).rejects.toThrow(NotAllowed); // nothing was published yet
    const names = async () => (await guest()).menu.map((c) => [c.name_bs, c.dishes.map((d) => [d.name_bs, d.price])]), before = await names();
    const { deleteCategory } = await import("@/server/menu");
    await startDraft(owner, { branch });
    const menu = await edited(), gone = menu.at(-1)!, [d] = menu[0].dishes;
    await save({ id: d.id, category: menu[0].id, name: "Promijenjeno", price: "11" });
    for (const x of gone.dishes) await deleteDish(owner, { branch, id: x.id });
    await deleteCategory(owner, { branch, id: gone.id });
    await publishDraft(owner, { branch });
    const changed = await names();
    expect(changed).not.toEqual(before);
    await expect(restoreMenu(waiter, { branch })).rejects.toThrow(NotAllowed);
    await restoreMenu(owner, { branch });
    expect(await names()).toEqual(changed);
    expect((await edited())[0].dishes[0].original_id).toBe(d.original_id);
    await publishDraft(owner, { branch });
    expect(await names()).toEqual(before);
  });
  test("deleting a whole category in the draft", async () => {
    await startDraft(owner, { branch });
    const last = (await edited()).at(-1)!, { deleteCategory } = await import("@/server/menu");
    for (const d of last.dishes) await deleteDish(owner, { branch, id: d.id });
    await deleteCategory(owner, { branch, id: last.id });
    await publishDraft(owner, { branch });
    expect((await guest()).menu.map((c) => c.name_bs)).not.toContain(last.name_bs);
  });
  test("throwing it away leaves the menu as it was", async () => {
    const before = await guest();
    await startDraft(owner, { branch });
    const { id, category } = await first();
    await save({ id, category, name: "Promijenjeno", price: "11" });
    await discardDraft(owner, { branch });
    expect(await guest()).toEqual(before);
    expect((await getEditedMenu(owner, branch)).draft).toBe(false);
  });
  test("sold out during a draft stays after publishing", async () => {
    await startDraft(owner, { branch });
    const { id, original } = await first();
    await setAvailable(waiter, { id: original!, available: false });
    expect((await edited())[0].dishes.find((d) => d.id === id)?.available).toBe(false);
    await publishDraft(owner, { branch });
    expect((await guestDishes()).find((d) => d.id === original)?.available).toBe(false);
  });
  test("a page that was open before the draft cannot change the menu of the guests", async () => {
    const { id, category, name } = await first();
    await startDraft(owner, { branch });
    await expect(save({ id, category, name, price: "1" })).rejects.toThrow(NotAllowed);
    await expect(save({ category, name: "Novo", price: "1" })).rejects.toThrow(NotAllowed);
    await expect(deleteDish(owner, { branch, id })).rejects.toThrow(NotAllowed);
  });
  test("the old price is checked against what guests really paid", async () => {
    await startDraft(owner, { branch });
    const { id, category, name, original } = await first(), limit = await limitOf(original!);
    await save({ id, category, name, price: "99" });
    await expect(save({ id, category, name, price: "50", old_price: "99" })).rejects.toEqual(REFUSED);
    await save({ id, category, name, price: "1", old_price: String(limit / 100) });
    await publishDraft(owner, { branch });
    expect((await guestDishes()).find((d) => d.id === original)).toMatchObject({ price: 100, old_price: limit });
  });
  test("only the owner or manager of this shop, and only one draft", async () => {
    for (const who of [waiter, stranger]) await expect(startDraft(who, { branch })).rejects.toThrow(/row-level security/);
    await startDraft(owner, { branch });
    await expect(startDraft(owner, { branch })).rejects.toThrow(/duplicate key/);
    for (const who of [waiter, stranger]) {
      await expect(publishDraft(who, { branch })).rejects.toThrow(NotAllowed);
      await expect(discardDraft(who, { branch })).rejects.toThrow(NotAllowed);
    }
  });
});

describe("daily offer", () => {
  const today = localTime(new Date()).weekday, tomorrow = (today + 1) % 7;
  const daily = (change: Form) => saveDaily(owner, dailyDish.parse({ ...FORM, price: "7,50", ...change }));
  test("is separate from the menu, and the search finds it only on its days", async () => {
    await daily({ name: "Dnevna mućkalica", weekdays: [String(today)] });
    await daily({ name: "Sutrašnji gulaš", weekdays: [String(tomorrow)] });
    expect((await guest()).daily.map((d) => [d.name_bs, d.weekdays])).toEqual([["Dnevna mućkalica", [today]], ["Sutrašnji gulaš", [tomorrow]]]);
    expect((await guestDishes()).map((d) => d.name_bs)).not.toContain("Dnevna mućkalica");
    expect((await searchShops(readFind({ q: "muckalica" }))).shops).toHaveLength(1);
    expect((await searchShops(readFind({ q: "sutrasnji" }))).shops).toEqual([]);
  });
  test("a draft does not touch it, and it can be changed meanwhile", async () => {
    await daily({ name: "Dnevno", weekdays: ["1"] });
    await startDraft(owner, { branch });
    const [{ id }] = await getDaily(owner, branch);
    await daily({ id, name: "Dnevno drugo", weekdays: ["1", "2"] });
    await publishDraft(owner, { branch });
    expect((await guest()).daily.map((d) => d.name_bs)).toEqual(["Dnevno drugo"]);
    await deleteDish(owner, { branch, id });
    expect((await guest()).daily).toEqual([]);
  });
  test("needs a day, and only the own shop can change it", async () => {
    expect(dailyDish.safeParse({ ...FORM, name: "Jelo", price: "5", weekdays: [] }).success).toBe(false);
    expect(dailyDish.safeParse({ ...FORM, name: "Jelo", price: "5", weekdays: ["7"] }).success).toBe(false);
    for (const who of [waiter, stranger])
      await expect(saveDaily(who, dailyDish.parse({ ...FORM, name: "Jelo", price: "5", weekdays: ["1"] }))).rejects.toThrow(/row-level security/);
  });
});

describe("drawing, food group and photo", () => {
  const photo = { small: Buffer.from("small"), large: Buffer.from("large") };
  test("they are saved with the dish and stay after a draft", async () => {
    const { id, category, name } = await first();
    await saveDish(owner, { ...dish.parse({ ...FORM, id, category, name, price: "10", art: "soup", food: "-" }), photo });
    const before = (await guestDishes()).find((d) => d.id === id)!;
    expect(before).toMatchObject({ art: "soup", food_auto: false, food_id: null, photo: expect.any(String) });
    await startDraft(owner, { branch });
    expect((await edited())[0].dishes[0]).toMatchObject({ original_id: id, art: "soup", food_auto: false, photo: before.photo });
    await publishDraft(owner, { branch });
    expect((await guestDishes()).find((d) => d.id === id)).toMatchObject({ art: "soup", food_auto: false, photo: before.photo });
  });
  test("a photo chosen in a draft belongs to the dish that guests see", async () => {
    await startDraft(owner, { branch });
    const { id, category, name, original } = await first();
    await saveDish(owner, { ...dish.parse({ ...FORM, id, category, name, price: "10" }), photo });
    expect((await guestDishes()).find((d) => d.id === original)!.photo).toBeTruthy();
    await saveDish(owner, { ...dish.parse({ ...FORM, id, category, name, price: "10" }), no_photo: true });
    expect((await guestDishes()).find((d) => d.id === original)!.photo).toBeNull();
  });
  test("only the owner or manager adds a photo or a recommendation", async () => {
    const { id, category, name } = await first();
    for (const person of [waiter, stranger]) {
      await expect(saveDish(person, { ...dish.parse({ ...FORM, id, category, name, price: "10" }), photo })).rejects.toThrow();
      await expect(setRecommended(person, { branch, id, recommended: true })).rejects.toThrow();
    }
    await setRecommended(owner, { branch, id, recommended: true });
    expect((await guestDishes()).find((d) => d.id === id)!.recommended).toBe(true);
  });
  test("the food group finds the shop, and a side dish does not", async () => {
    const search = async (food: string) => (await searchShops(readFind({ food }))).shops.map((s) => s.slug);
    expect(await search("pizza")).toContain(slug);
    for (const d of (await guestDishes()).filter((x) => x.art.startsWith("pizza"))) await db.query("update dishes set food_auto = false where id = $1", [d.id]);
    expect(await search("pizza")).not.toContain(slug);
  });
});
