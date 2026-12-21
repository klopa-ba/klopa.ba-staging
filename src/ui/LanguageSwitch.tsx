"use client";
import { useEffect, useRef } from "react";
import { LANGS, translator, type Lang } from "@/i18n/texts";

/** The choice BS/EN. When Admin switched English off, it is not shown, and a page in English goes back to Bosnian by itself, unless the guest reads a menu in German or Turkish. */
export function LanguageSwitch({ lang, english, menuLang }: { lang: Lang; english: boolean; menuLang?: boolean }) {
  const back = useRef<HTMLFormElement>(null), leave = !english && !menuLang && lang === "en";
  useEffect(() => { if (leave) back.current?.submit(); }, [leave]);
  if (leave) return <form ref={back} action="/api/v1/language" method="post"><input type="hidden" name="lang" value="bs" /></form>;
  if (!english) return null;
  return (
    <form action="/api/v1/language" method="post" className="segment lang-switch" role="group" aria-label={translator(lang)("app.language")}>
      {LANGS.map((l) => <button key={l} name="lang" value={l} className={l === lang ? "active" : ""} aria-pressed={l === lang}>{l.toUpperCase()}</button>)}
    </form>
  );
}
