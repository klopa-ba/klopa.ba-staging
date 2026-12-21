import { MENU_LANGS, type MenuLang } from "@/core/languages";
import { translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";

/** Buttons with the languages of this menu. Nothing when the shop added none: the switch BS/EN at the top is enough. */
export function LangPick({ lang, shop }: { lang: Lang; shop: { languages: MenuLang[]; menuLang: MenuLang | null } }) {
  const t = translator(lang), now = shop.menuLang ?? lang;
  if (!shop.languages.length) return null;
  return (
    <form action="/api/v1/language" method="post" className="lang-pick" role="group" aria-label={t("lang.menu")}>
      <Icon name="globe" /><span>{t("lang.menu")}</span>
      {[["bs", "Bosanski"], ["en", "English"], ...shop.languages.map((l) => [l, MENU_LANGS[l]])].map(([l, name]) => <button key={l} name="lang" value={l} lang={l} className={`chip ${l === now ? "active" : ""}`} aria-pressed={l === now}>{name}</button>)}
    </form>
  );
}
