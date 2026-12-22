import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { isDone, isMenuLang, suggestion, withWords, wordsOf, type languageOnly, type languageSwitch, type MenuLang, type Translations, type translationForm } from "@/core/languages";
import { plain } from "@/core/menu";
import type { Part } from "@/core/orders";
import { asMember } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { checkTexts } from "./guard";
import { hasDraft, logForShop, readGroups, type Tx } from "./menu";

/* Translations belong to the menu that the owner or manager changes now: the draft while there is one. The daily offer never has a draft. */

/** "extras" are the choices of the options and the ingredients. They live inside their group or dish. */
type Table = "menu_categories" | "dishes" | "option_groups" | "extras";
type Text = { id: string; table: Table; category_id: string | null; name_bs: string; name_en: string; description_bs: string; description_en: string; translations: unknown;
  /** Of an extra: every way in which the shop wrote it. */
  names?: string[] };

/** Everything in a menu that needs a translation. */
async function parts(tx: Tx, branch: string): Promise<Text[]> {
  const draft = await hasDraft(tx, branch);
  const categories = await tx.selectFrom("menu_categories").select(["id", "name_bs", "name_en", "translations"]).where("branch_id", "=", branch).where("draft", "=", draft).orderBy("position").orderBy("id").execute();
  const dishes = await tx.selectFrom("dishes").select(["id", "category_id", "name_bs", "name_en", "description_bs", "description_en", "translations"]).where("branch_id", "=", branch)
    .where((e) => e.or([e("draft", "=", draft), e("weekdays", "is not", null)])).orderBy("position").orderBy("created_at").orderBy("id").execute();
  const groups = await readGroups(tx, branch, draft), none = { category_id: null, description_bs: "", description_en: "" };
  const inside = [...groups.flatMap((g) => g.choices), ...(await tx.selectFrom("dishes").select("parts").where("branch_id", "=", branch).where((e) => e.or([e("draft", "=", draft), e("weekdays", "is not", null)])).orderBy("position").orderBy("id").execute()).flatMap((d) => d.parts as Part[])];
  // "Luk" can be in ten dishes. It is translated once.
  const extras = [...Map.groupBy(inside, (x) => plain(x.name_bs)).values()].map((same) => ({ ...none, ...(same.find((x) => x.translations) ?? same[0]), id: same[0].id, names: [...new Set(same.map((x) => x.name_bs))], translations: same.find((x) => x.translations)?.translations ?? {}, table: "extras" as const }));
  return [...groups.map((g) => ({ ...none, id: g.id, name_bs: g.name_bs, name_en: g.name_en, translations: g.translations, table: "option_groups" as const })), ...extras, ...categories.map((c) => ({ ...c, table: "menu_categories" as const, category_id: null, description_bs: "", description_en: "" })), ...dishes.map((d) => ({ ...d, table: "dishes" as const }))];
}

/** The groups of the page "Menu languages": the categories themselves, the dishes of each category, and the daily offer. */
export const readLanguages = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const shop = await db.selectFrom("branches").select("languages").where("id", "=", branch).executeTakeFirstOrThrow(), all = await parts(db, branch);
    const languages = shop.languages.filter(isMenuLang), categories = all.filter((x) => x.table === "menu_categories"), dishes = all.filter((x) => x.table === "dishes");
    const rows = (list: Text[]) => list.map((x) => ({ id: x.id, name_bs: x.name_bs, name_en: x.name_en, description_bs: x.description_bs, description_en: x.description_en, words: Object.fromEntries(languages.map((l) => [l, wordsOf(x, l)])) }));
    return {
      draft: await hasDraft(db, branch), languages, total: all.length, done: Object.fromEntries(languages.map((l) => [l, all.filter((x) => isDone(x, l)).length])),
      groups: [
        { id: "categories", title: null, rows: rows(categories) },
        ...categories.map((c) => ({ id: c.id, title: { name_bs: c.name_bs, name_en: c.name_en }, rows: rows(dishes.filter((d) => d.category_id === c.id)) })),
        { id: "daily", title: null, rows: rows(dishes.filter((d) => !d.category_id)) },
        { id: "options", title: null, rows: rows(all.filter((x) => x.table === "option_groups" || x.table === "extras")) },
      ].filter((g) => g.rows.length),
    };
  });
export type LanguagesPage = Awaited<ReturnType<typeof readLanguages>>;

/** Takes a language away or adds it. The translations stay, so nothing is lost when it comes back. */
export const switchLanguage = (me: string, s: z.output<typeof languageSwitch>) =>
  asMember(me, async (tx) => {
    const shop = await tx.selectFrom("branches").select("languages").where("id", "=", s.branch).forUpdate().executeTakeFirst();
    if (s.on && !(await sql<{ ok: boolean }>`select private.has_function(${s.branch}, 'languages') or private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new Refused("mod.needPaid");
    const done = await tx.updateTable("branches").set({ languages: [...(shop?.languages ?? []).filter((l) => l !== s.lang), ...(s.on ? [s.lang] : [])] }).where("id", "=", s.branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, s.branch, s.on ? "language_added" : "language_removed", "");
  });

/** Writes a translation into everything with this name inside a list. */
const inList = (column: "choices" | "parts", x: Text, translations: Translations) => {
  return sql<string>`(select coalesce(jsonb_agg(case when c ->> 'name_bs' = any (${x.names ?? []}::text[]) then c || jsonb_build_object('translations', ${JSON.stringify(translations)}::jsonb) else c end order by i), '[]') from jsonb_array_elements(${sql.ref(column)}) with ordinality l (c, i))`;
};
async function write(tx: Tx, branch: string, changes: { x: Text; translations: Translations }[]) {
  const draft = changes.some(({ x }) => x.table === "extras") && (await hasDraft(tx, branch));
  for (const { x, translations } of changes) {
    if (x.table === "extras") {
      await tx.updateTable("option_groups").set({ choices: inList("choices", x, translations) }).where("branch_id", "=", branch).where("draft", "=", draft).execute();
      await tx.updateTable("dishes").set({ parts: inList("parts", x, translations) }).where("branch_id", "=", branch).where((e) => e.or([e("draft", "=", draft), e("weekdays", "is not", null)])).where("parts", "<>", sql<string>`'[]'::jsonb`).execute();
      continue;
    }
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

export async function saveTranslations(me: string, f: z.output<typeof translationForm>) {
  const words = [...f.texts.values()];
  await checkTexts(me, f.branch, "dish", words.map((x) => x.desc), words.map((x) => x.name));
  return writeTranslations(me, f);
}
const writeTranslations = (me: string, f: z.output<typeof translationForm>) =>
  asMember(me, async (tx) => {
    const all = await start(tx, f.branch, f.lang);
    // The form belongs to a menu that is not edited any more, for example because the draft was published meanwhile.
    if ([...f.texts.keys()].some((id) => !all.some((x) => x.id === id))) throw new NotAllowed();
    const changes = all.flatMap((x) => {
      const now = wordsOf(x, f.lang), next = f.texts.get(x.id);
      // Dishes without a description have no field for it. An older translation of it is kept.
      return next && (next.name !== now.name || (x.description_bs && next.desc !== now.desc)) ? [{ x, translations: withWords(x, f.lang, { name: next.name, desc: x.description_bs ? next.desc : now.desc }) }] : [];
    });
    await write(tx, f.branch, changes);
    if (changes.length) await logForShop(tx, me, f.branch, "translated", "");
  });

/** Fills in the names that the word list knows. What the shop wrote stays. */
export const translateByList = (me: string, { branch, lang }: z.output<typeof languageOnly>) =>
  asMember(me, async (tx) => {
    const all = await start(tx, branch, lang);
    const changes = all.flatMap((x) => { const name = suggestion(x, lang); return name ? [{ x, translations: withWords(x, lang, { name, desc: wordsOf(x, lang).desc }) }] : []; });
    await write(tx, branch, changes);
    if (changes.length) await logForShop(tx, me, branch, "translated", "");
    return { added: changes.length, left: all.filter((x) => !isDone(x, lang)).length - changes.length };
  });
