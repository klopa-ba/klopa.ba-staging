import { LANGS, translator, type Lang } from "@/i18n/texts";

export function LanguageSwitch({ lang }: { lang: Lang }) {
  return (
    <form action="/api/v1/language" method="post" className="segment lang-switch" role="group" aria-label={translator(lang)("app.language")}>
      {LANGS.map((l) => <button key={l} name="lang" value={l} className={l === lang ? "active" : ""} aria-pressed={l === lang}>{l.toUpperCase()}</button>)}
    </form>
  );
}
