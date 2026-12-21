import "server-only";
import type { z } from "zod";
import { isDone, isMenuLang, suggestion, withWords, wordsOf, type languageOnly, type languageSwitch, type MenuLang, type Translations, type translationForm } from "@/core/languages";
import { asMember } from "@/db";
import { NotAllowed } from "./accounts";
import { hasDraft, logForShop, type Tx } from "./menu";

/* Translations belong to the menu that the owner or manager changes now: the draft while there is one. The daily offer never has a draft. */

type Table = "menu_categories" | "dishes";
type Part = { id: string; table: Table; category_id: string | null; name_bs: string; name_en: string; description_bs: string; description_en: string; translations: unknown };

/** Everything in a menu that needs a translation. */
async function parts(tx: Tx, branch: string): Promise<Part[]> {
  const draft = await hasDraft(tx, branch);
  const categories = await tx.selectFrom("menu_categories").select(["id", "name_bs", "name_en", "translations"]).where("branch_id", "=", branch).where("draft", "=", draft).orderBy("position").orderBy("id").execute();
  const dishes = await tx.selectFrom("dishes").select(["id", "category_id", "name_bs", "name_en", "description_bs", "description_en", "translations"]).where("branch_id", "=", branch)
    .where((e) => e.or([e("draft", "=", draft), e("weekdays", "is not", null)])).orderBy("position").orderBy("created_at").orderBy("id").execute();
  return [...categories.map((c) => ({ ...c, table: "menu_categories" as const, category_id: null, description_bs: "", description_en: "" })), ...dishes.map((d) => ({ ...d, table: "dishes" as const }))];
}

/** The groups of the page "Menu languages": the categories themselves, the dishes of each category, and the daily offer. */
export const readLanguages = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const shop = await db.selectFrom("branches").select("languages").where("id", "=", branch).executeTakeFirstOrThrow(), all = await parts(db, branch);
    const languages = shop.languages.filter(isMenuLang), categories = all.filter((x) => x.table === "menu_categories"), dishes = all.filter((x) => x.table === "dishes");
    const rows = (list: Part[]) => list.map((x) => ({ id: x.id, name_bs: x.name_bs, name_en: x.name_en, description_bs: x.description_bs, description_en: x.description_en, words: Object.fromEntries(languages.map((l) => [l, wordsOf(x, l)])) }));
    return {
      draft: await hasDraft(db, branch), languages, total: all.length, done: Object.fromEntries(languages.map((l) => [l, all.filter((x) => isDone(x, l)).length])),
      groups: [
        { id: "categories", title: null, rows: rows(categories) },
        ...categories.map((c) => ({ id: c.id, title: { name_bs: c.name_bs, name_en: c.name_en }, rows: rows(dishes.filter((d) => d.category_id === c.id)) })),
        { id: "daily", title: null, rows: rows(dishes.filter((d) => !d.category_id)) },
      ].filter((g) => g.rows.length),
    };
  });
export type LanguagesPage = Awaited<ReturnType<typeof readLanguages>>;

/** Takes a language away or adds it. The translations stay, so nothing is lost when it comes back. */
export const switchLanguage = (me: string, s: z.output<typeof languageSwitch>) =>
  asMember(me, async (tx) => {
    const shop = await tx.selectFrom("branches").select("languages").where("id", "=", s.branch).forUpdate().executeTakeFirst();
    const done = await tx.updateTable("branches").set({ languages: [...(shop?.languages ?? []).filter((l) => l !== s.lang), ...(s.on ? [s.lang] : [])] }).where("id", "=", s.branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, s.branch, s.on ? "language_added" : "language_removed", "");
  });

async function write(tx: Tx, changes: { x: Part; translations: Translations }[]) {
  for (const { x, translations } of changes) {
    const done = await tx.updateTable(x.table).set({ translations: JSON.stringify(translations) }).where("id", "=", x.id).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
  }
}
/** Only a language that the shop has. PostgreSQL refuses people who may not change the menu. */
async function start(tx: Tx, branch: string, lang: MenuLang) {
  const shop = await tx.selectFrom("branches").select("languages").where("id", "=", branch).executeTakeFirst();
  if (!shop?.languages.includes(lang)) throw new NotAllowed();
  return parts(tx, branch);
}

export const saveTranslations = (me: string, f: z.output<typeof translationForm>) =>
  asMember(me, async (tx) => {
    const all = await start(tx, f.branch, f.lang);
    // The form belongs to a menu that is not edited any more, for example because the draft was published meanwhile.
    if ([...f.texts.keys()].some((id) => !all.some((x) => x.id === id))) throw new NotAllowed();
    const changes = all.flatMap((x) => {
      const now = wordsOf(x, f.lang), next = f.texts.get(x.id);
      // Dishes without a description have no field for it. An older translation of it is kept.
      return next && (next.name !== now.name || (x.description_bs && next.desc !== now.desc)) ? [{ x, translations: withWords(x, f.lang, { name: next.name, desc: x.description_bs ? next.desc : now.desc }) }] : [];
    });
    await write(tx, changes);
    if (changes.length) await logForShop(tx, me, f.branch, "translated", "");
  });

/** Fills in the names that the word list knows. What the shop wrote stays. */
export const translateByList = (me: string, { branch, lang }: z.output<typeof languageOnly>) =>
  asMember(me, async (tx) => {
    const all = await start(tx, branch, lang);
    const changes = all.flatMap((x) => { const name = suggestion(x, lang); return name ? [{ x, translations: withWords(x, lang, { name, desc: wordsOf(x, lang).desc }) }] : []; });
    await write(tx, changes);
    if (changes.length) await logForShop(tx, me, branch, "translated", "");
    return { added: changes.length, left: all.filter((x) => !isDone(x, lang)).length - changes.length };
  });
