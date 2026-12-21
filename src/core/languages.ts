import { z } from "zod";
import { plain } from "./menu";
import { WORDS } from "./words";

/** Languages that a shop can add to its menu. Bosnian and English are always there. */
export const MENU_LANGS = { de: "Deutsch", tr: "Türkçe" } as const;
export type MenuLang = keyof typeof MENU_LANGS;
export const MENU_LANG_IDS = Object.keys(MENU_LANGS) as MenuLang[];
export const isMenuLang = (x: unknown): x is MenuLang => typeof x === "string" && Object.hasOwn(MENU_LANGS, x);
/** The card with the QR code speaks to the guest, so its text is in the language of the menu. */
export const CARD_TEXTS = {
  en: { name: "English", title: "Menu", text: "Scan the code to read the menu in English." },
  de: { name: MENU_LANGS.de, title: "Speisekarte", text: "Code scannen und die Karte auf Deutsch lesen." },
  tr: { name: MENU_LANGS.tr, title: "Menü", text: "Kodu okutun, menüyü Türkçe okuyun." },
} as const;
/** The language of the menu that a guest chose, beside the language of the pages. */
export const MENU_LANG_COOKIE = "menu_lang";

export type Translations = Partial<Record<MenuLang, { name?: string; desc?: string }>>;
export type Translated = { name_bs: string; translations?: unknown };
const of = (x: Translated) => (x.translations ?? {}) as Translations;
export const isDone = (x: Translated, lang: MenuLang) => Boolean(of(x)[lang]?.name);
export const wordsOf = (x: Translated, lang: MenuLang) => ({ name: of(x)[lang]?.name ?? "", desc: of(x)[lang]?.desc ?? "" });

/** New texts of one language. The other languages stay. */
export function withWords(x: Translated, lang: MenuLang, words: { name: string; desc: string }): Translations {
  const next = { ...of(x) };
  delete next[lang];
  if (words.name || words.desc) next[lang] = { ...(words.name && { name: words.name }), ...(words.desc && { desc: words.desc }) };
  return next;
}

/** The translation from the word list, only when the name is still missing. */
export const suggestion = (x: Translated, lang: MenuLang) => (isDone(x, lang) ? undefined : WORDS.get(plain(x.name_bs.trim()))?.[lang]);

/** What a guest reads. The pages are then in English, so a translation simply takes the place of the English text, and a missing one stays English. */
export function inMenuLang<T extends Translated & { name_en: string; description_en?: string }>(x: T, lang: MenuLang | null): T {
  const words = lang && of(x)[lang];
  return { ...x, translations: {}, ...(words && { name_en: words.name || x.name_en, ...("description_en" in x && { description_en: words.desc || x.description_en }) }) };
}

const lang = z.enum(MENU_LANG_IDS as [MenuLang, ...MenuLang[]]), branch = z.uuid();
export const languageSwitch = z.object({ branch, lang, on: z.enum(["true", "false"]).transform((x) => x === "true") });
export const languageOnly = z.object({ branch, lang });
/** The form sends "name:<id>" and "desc:<id>" for categories and dishes. */
export const translationForm = languageOnly.loose().transform((form, ctx) => {
  const texts = new Map<string, { name: string; desc: string }>();
  for (const [key, value] of Object.entries(form)) {
    const [, field, id] = /^(name|desc):([0-9a-f-]{36})$/.exec(key) ?? [];
    if (!id) continue;
    const text = typeof value === "string" ? value.trim() : "";
    if (text.length > (field === "name" ? 80 : 400)) { ctx.addIssue({ code: "custom", path: ["name_en"], message: "long" }); return z.NEVER; }
    texts.set(id, { ...(texts.get(id) ?? { name: "", desc: "" }), [field]: text });
  }
  return { branch: form.branch, lang: form.lang, texts };
});
