"use client";
import { useState, useTransition } from "react";
import { MENU_LANGS, type MenuLang } from "@/core/languages";
import { fill, translator, type Lang } from "@/i18n/texts";
import { saveTranslationsAction, translateByListAction } from "@/server/actions";
import type { LanguagesPage } from "@/server/languages";
import { ActionForm } from "./ActionForm";
import { Icon } from "./Icon";
import { say } from "./kit";
import { toast } from "./toast";

type Group = LanguagesPage["groups"][number];

/** The texts of the menu in one language, group by group. */
export function TranslateForm({ lang, branch, page: { languages, groups } }: { lang: Lang; branch: string; page: LanguagesPage }) {
  const t = translator(lang), [wanted, setTab] = useState<MenuLang>(), [busy, start] = useTransition();
  // A language that was just added opens at once.
  const [before, setBefore] = useState(languages);
  if (before.join() !== languages.join()) { setBefore(languages); setTab(languages.find((l) => !before.includes(l)) ?? wanted); }
  const tab = languages.find((l) => l === wanted) ?? languages[0];
  if (!tab) return null;
  const auto = () => start(async () => {
    const data = new FormData();
    data.set("branch", branch); data.set("lang", tab);
    const { error, added = 0, left = 0 } = await translateByListAction({}, data);
    if (error) toast(t(error), true);
    else toast(fill(t(left ? "lang.autoLeft" : "lang.autoDone"), { n: added, m: left }));
  });
  const titleOf = (g: Group) => (g.title ? say(lang, g.title) : t(g.id === "daily" ? "daily.title" : g.id === "options" ? "opt.title" : "lang.categories"));
  // The key contains the saved text, so a field shows what "translate automatically" filled in, and the other fields keep what is typed.
  const line = (x: Group["rows"][number]) => {
    const words = x.words[tab] ?? { name: "", desc: "" };
    return (
      <div key={x.id} className="tr-row">
        <span><strong>{x.name_bs}</strong>{x.description_bs && <small>{x.description_bs}</small>}</span>
        <span className="stack tight">
          <input key={`${tab}:${words.name}`} className="input" name={`name:${x.id}`} lang={tab} defaultValue={words.name} aria-label={`${x.name_bs}: ${t("cat.name")}`} placeholder={x.name_en || x.name_bs} maxLength={80} />
          {x.description_bs && <input key={`${tab}:d:${words.desc}`} className="input" name={`desc:${x.id}`} lang={tab} defaultValue={words.desc} aria-label={`${x.name_bs}: ${t("lang.desc")}`} placeholder={x.description_en || x.description_bs} maxLength={400} />}
        </span>
      </div>
    );
  };
  return (
    <section className="panel stack">
      <div className="panel-head" style={{ margin: 0 }}>
        <div><h2>{t("lang.texts")}</h2><p>{t("lang.textsSub")}</p></div>
        <button type="button" className="btn ink" title={t("lang.autoHint")} disabled={busy || !groups.length} onClick={auto}><Icon name="globe" />{t("lang.auto")}</button>
      </div>
      {languages.length > 1 && <div><div className="segment" role="group" aria-label={t("lang.texts")}>{languages.map((l) => <button key={l} type="button" className={l === tab ? "active" : ""} aria-pressed={l === tab} onClick={() => setTab(l)}>{MENU_LANGS[l]}</button>)}</div></div>}
      {!groups.length ? <p className="muted">{t("lang.none")}</p> : (
        <ActionForm lang={lang} action={saveTranslationsAction} button="shop.save" keep className="stack">
          <input type="hidden" name="branch" value={branch} /><input type="hidden" name="lang" value={tab} />
          <div>{groups.map((g, i) => <details key={g.id} className="tr-part" open={i === 0 || undefined}><summary>{titleOf(g)} <small>{g.rows.filter((x) => x.words[tab]?.name).length}/{g.rows.length}</small></summary>{g.rows.map(line)}</details>)}</div>
        </ActionForm>
      )}
    </section>
  );
}
