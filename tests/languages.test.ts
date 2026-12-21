import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { readFind } from "@/core/find";
import { inMenuLang, languageSwitch, suggestion, translationForm, withWords } from "@/core/languages";
import { shopDetails, shopKinds } from "@/core/shop";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

vi.mock("server-only", () => ({}));
const { readLanguages, saveTranslations, switchLanguage, translateByList } = await import("@/server/languages");
const { getPublicShop } = await import("@/server/menu");
const { publishDraft, restoreMenu, startDraft } = await import("@/server/menu-draft");
const { readKinds, saveKinds } = await import("@/server/manage-shops");
const { deleteEntry, readCatalog, saveEntry, switchEntry } = await import("@/server/catalog");
const { switchFilter } = await import("@/server/settings");
const { searchShops } = await import("@/server/shops");
const { NotAllowed } = await import("@/server/accounts");

const branch = "00000000-0000-4000-8000-000000000101", slug = "pizzeria-roma";
let db: PGlite, empty: Blob, owner: string, manager: string, waiter: string, stranger: string, admin: string;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  const id = async (name: string) => (await db.query<{ id: string }>("select id from users where username = $1", [name])).rows[0].id;
  [owner, manager, waiter, stranger, admin] = [await id("roma.vlasnik"), await id("roma.menadzer"), await id("roma.konobar"), await id("sonihan.vlasnik"), await id("klopa.admin")];
}, 30_000);

const add = (me: string, on = true, lang: "de" | "tr" = "de") => switchLanguage(me, { branch, lang, on });
const write = (me: string, texts: Record<string, string>, lang = "de") => saveTranslations(me, translationForm.parse({ branch, lang, ...texts }));
const guest = async (lang?: string) => (await getPublicShop(slug, lang))!;
const dishOf = async (lang?: string) => (await guest(lang)).menu[0].dishes[0];

describe("rules", () => {
  const x = { name_bs: "Čaj", name_en: "Tea", description_en: "Hot", translations: { de: { name: "Tee" } } };
  test("a translation takes the place of the English text, and a missing one stays English", () => {
    expect(inMenuLang(x, "de")).toMatchObject({ name_en: "Tee", description_en: "Hot", translations: {} });
    expect(inMenuLang(x, "tr")).toMatchObject({ name_en: "Tea" });
    expect(inMenuLang(x, null)).toMatchObject({ name_en: "Tea", translations: {} });
  });
  test("the word list fills only what is missing", () => expect([suggestion(x, "de"), suggestion(x, "tr"), suggestion({ name_bs: "Nepoznato", translations: {} }, "de")]).toEqual([undefined, "Çay", undefined]));
  test("empty texts remove the language, and the others stay", () => {
    expect(withWords({ name_bs: "a", translations: { de: { name: "A" }, tr: { name: "B" } } }, "de", { name: "", desc: "" })).toEqual({ tr: { name: "B" } });
  });
  test("strange input is refused", () => {
    expect(languageSwitch.safeParse({ branch, lang: "fr", on: "true" }).success).toBe(false);
    expect(translationForm.safeParse({ branch, lang: "de", [`name:${branch}`]: "x".repeat(81) }).success).toBe(false);
    expect(translationForm.parse({ branch, lang: "de", "name:other": "x" }).texts.size).toBe(0);
    expect(["4", "121", "abc", "20"].map((n) => shopDetails.safeParse({ branch, name: "Test", address: "Ulica 1", phone: "035 555 101", description_bs: "", description_en: "", prep_minutes: n }).success)).toEqual([false, false, false, true]);
  });
});

describe("languages of a menu", () => {
  test("guests see a language only while the shop has it, and nothing is lost", async () => {
    await add(owner);
    await write(owner, { [`name:${(await dishOf()).id}`]: "Test Deutsch" });
    expect((await dishOf("de")).name_en).toBe("Test Deutsch");
    expect((await dishOf()).name_en).not.toBe("Test Deutsch");
    expect([(await guest("tr")).menuLang, (await guest("fr")).menuLang]).toEqual([null, null]);
    await add(owner, false);
    expect([(await guest("de")).menuLang, (await dishOf("de")).name_en === "Test Deutsch"]).toEqual([null, false]);
    await add(owner);
    expect((await dishOf("de")).name_en).toBe("Test Deutsch");
  });
  test("filling in keeps what the shop wrote", async () => {
    await add(manager);
    await write(manager, { [`name:${(await dishOf()).id}`]: "Eigener Name" });
    const { added, left } = await translateByList(manager, { branch, lang: "de" }), page = await readLanguages(manager, branch);
    expect(added).toBeGreaterThan(10);
    expect(page.done.de).toBe(added + 1);
    expect(page.total - page.done.de).toBe(left);
    expect((await dishOf("de")).name_en).toBe("Eigener Name");
    expect((await translateByList(manager, { branch, lang: "de" })).added).toBe(0);
  });
  test("translations go through a draft, and come back with the previous menu", async () => {
    await add(owner);
    const id = (await dishOf()).id;
    await write(owner, { [`name:${id}`]: "Alt" });
    await startDraft(owner, { branch });
    const copy = (await readLanguages(owner, branch)).groups.flatMap((g) => g.rows).find((r) => r.words.de.name === "Alt")!;
    expect(copy.id).not.toBe(id);
    await expect(write(owner, { [`name:${id}`]: "Neu" })).rejects.toThrow(NotAllowed); // a page from before the draft
    await write(owner, { [`name:${copy.id}`]: "Neu" });
    expect((await dishOf("de")).name_en).toBe("Alt");
    await publishDraft(owner, { branch });
    expect(await dishOf("de")).toMatchObject({ id, name_en: "Neu" });
    await restoreMenu(owner, { branch });
    await publishDraft(owner, { branch });
    expect(await dishOf("de")).toMatchObject({ id, name_en: "Alt" });
  });
  test("only the owner or manager, and only a language that the shop has", async () => {
    await expect(write(owner, {})).rejects.toThrow(NotAllowed);
    await add(owner);
    const id = (await dishOf()).id;
    for (const who of [waiter, stranger]) {
      await expect(add(who, true, "tr")).rejects.toThrow(NotAllowed);
      await expect(write(who, { [`name:${id}`]: "X" })).rejects.toThrow(NotAllowed);
      await expect(translateByList(who, { branch, lang: "de" })).rejects.toThrow(NotAllowed);
    }
  });
});

describe("categories of a shop", () => {
  const kinds = (x: Record<string, unknown>) => shopKinds.parse({ branch, types: ["pizzeria"], foods: [], cuisines: [], ...x });
  const found = async (params: Record<string, string>) => (await searchShops(readFind({ town: "all", ...params }))).shops.map((s) => s.slug);
  test("guests find the shop by what it ticked", async () => {
    expect(await found({ cuisine: "turkish" })).toEqual([]);
    const before = await readKinds(owner, branch), food = before.foods.find((f) => !before.onMenu[f.id])!.id;
    expect(await found({ food })).not.toContain(slug);
    await saveKinds(manager, kinds({ types: ["bakery"], foods: [food], cuisines: ["turkish"], halal: "on" }));
    expect(await found({ cuisine: "turkish" })).toEqual([slug]);
    expect(await found({ food })).toContain(slug);
    expect(await found({ food, vegan: "on" })).not.toContain(slug); // a diet needs a dish
    expect(await found({ type: "bakery", halal: "on" })).toEqual([slug]);
    expect((await readKinds(owner, branch)).own).toEqual({ types: ["bakery"], foods: [food], cuisines: ["turkish"] });
  });
  test("not by the waiter, by somebody else, or with something unknown", async () => {
    for (const who of [waiter, stranger]) await expect(saveKinds(who, kinds({}))).rejects.toThrow(NotAllowed);
    await expect(saveKinds(owner, kinds({ cuisines: ["nema"] }))).rejects.toThrow("kinds.stale");
    expect(shopKinds.safeParse({ branch, types: [], foods: [], cuisines: [] }).success).toBe(false);
  });
  test("PostgreSQL itself refuses others", async () => {
    const as = (who: string | null, query: string, values: unknown[] = []) => db.transaction(async (tx) => {
      if (who) await tx.query("select set_config('app.user_id', $1, true)", [who]);
      await tx.exec(`set local role ${who ? "app_member" : "anon"}`);
      return tx.query(query, values);
    });
    for (const [table, value] of [["branch_types", "bakery"], ["branch_foods", "pizza"], ["branch_cuisines", "asian"]]) {
      for (const who of [waiter, stranger]) {
        await expect(as(who, `insert into ${table} values ($1, $2)`, [branch, value])).rejects.toThrow(/row-level security/);
        expect((await as(who, `delete from ${table} where branch_id = $1`, [branch])).affectedRows).toBe(0);
      }
      await expect(as(null, `delete from ${table}`)).rejects.toThrow(/permission denied/);
    }
    await expect(as(owner, "insert into cuisine_types (id, name_bs) values ('x', 'X')")).rejects.toThrow(/row-level security/);
    expect((await as(owner, "update cuisine_types set active = false")).affectedRows).toBe(0);
    await expect(as(null, "update branches set halal = true")).rejects.toThrow(/permission denied/);
    // The types of a shop that is not active stay hidden from guests, and so do its food and cuisines.
    await db.query("update branches set status = 'suspended' where id = $1", [branch]);
    for (const table of ["branch_foods", "branch_cuisines"]) expect((await as(null, `select 1 from ${table} where branch_id = $1`, [branch])).rows).toEqual([]);
  });
});

describe("cuisines and filters of Admin", () => {
  test("add, hide and delete", async () => {
    await saveEntry(admin, { kind: "cuisines", name: "Grčka", name_en: "Greek" });
    expect((await readCatalog(admin)).cuisines.at(-1)).toMatchObject({ id: "greek", name_bs: "Grčka", used: 0 });
    await switchEntry(admin, { kind: "cuisines", id: "italian", on: false });
    expect((await searchShops(readFind({ town: "all" }))).cuisines.map((c) => c.id)).not.toContain("italian");
    await deleteEntry(admin, { kind: "cuisines", id: "italian" }); // Roma uses it
    expect((await readKinds(owner, branch)).own.cuisines).toEqual([]);
  });
  test("a filter that is off does not count", async () => {
    const italian = () => searchShops(readFind({ town: "all", cuisine: "italian" }));
    expect((await italian()).shops).toHaveLength(1);
    await switchFilter(admin, { id: "cuisine", on: false });
    const result = await italian();
    expect([result.shops.length > 1, result.cuisines]).toEqual([true, []]);
  });
});
