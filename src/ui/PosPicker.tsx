"use client";
import { bestOf, endOf, plusDays, positions, type Campaign, type Position, type Wish } from "@/core/marketing";
import { fill, translator, type Lang } from "@/i18n/texts";
import { dateText } from "./order-text";

/* Choosing a position in a row of the home page: 1, 2, 3 … with the date when a taken one is free. As js/core/positions.js of the prototype. */

const say = (lang: Lang, p: Position) => (p.free ? translator(lang)("pos.free") : p.at === Infinity ? translator(lang)("pos.taken") : fill(translator(lang)("pos.from"), { n: dateText(p.at) }));
/** The chosen position, or the first free one. */
export const chosenOf = (list: Position[], pos?: number) => list.find((p) => p.pos === pos) ?? bestOf(list);

type Props = { lang: Lang; all: Campaign[]; wish: Wish; slots: number; now: number; townName: string; pos?: number; onPick: (pos: number) => void; /** Names of shops, only for Klopa. */ names?: Map<string, string> };
export function PosPicker({ lang, all, wish: x, slots, now, townName, pos, onPick, names }: Props) {
  const t = translator(lang), list = positions(all, x, slots, now), at = chosenOf(list, pos), end = x.to ?? (at.at === Infinity ? 0 : plusDays(at.at, x.days)), own = Boolean(at.by && at.by.branch === x.branch);
  const sooner = at.free ? [] : list.filter((p) => p.free || p.at < at.at).sort((a, b) => (a.free ? 0 : a.at) - (b.free ? 0 : b.at) || a.pos - b.pos);
  return (
    <fieldset className="pos-pick">
      <legend className="label">{fill(t("pos.title"), { n: townName })}</legend>
      <div className="pos-cards">{list.map((p) => (
        <label key={p.pos} className={`pos-card ${p.free ? "free" : ""}`}><input type="radio" name="adPos" value={p.pos} checked={p.pos === at.pos} onChange={() => onPick(p.pos)} /><b className="num">{p.pos}.</b><span>{say(lang, p)}</span>{names && p.by && <small>{names.get(p.by.branch)}</small>}</label>
      ))}</div>
      <div className={`notice ${at.free ? "green" : "amber"}`} role="status">
        <p>{at.free ? fill(t(x.to ? "pos.okNow" : "pos.ok"), { n: at.pos, a: dateText(at.at), b: dateText(end) }) : (
          <>{own ? fill(t(names ? "pos.own" : "pos.ownYou"), { n: dateText(endOf(at.by!, now)) }) : `${fill(t("pos.busy"), { n: at.pos })}${names && at.by ? ` (${names.get(at.by.branch) ?? ""})` : ""}.`} {at.at === Infinity ? t("pos.other") : <strong>{fill(t("pos.later"), { a: dateText(at.at), b: dateText(end) })}</strong>}</>
        )}</p>
        {!own && sooner.length > 0 && <p className="row wrap pos-more"><span>{t("pos.sooner")}</span>{sooner.map((p) => <button key={p.pos} type="button" className="chip" onClick={() => onPick(p.pos)}>{p.pos}. {say(lang, p).toLowerCase()}</button>)}</p>}
      </div>
    </fieldset>
  );
}

/** When every position of a town is free, counted from today. */
export function PosFree({ lang, list, townName, off, onPick }: { lang: Lang; list: Position[]; townName: string; off: boolean; onPick: (pos: number) => void }) {
  const t = translator(lang);
  return <div><p className="label">{fill(t("pos.when"), { n: townName })}</p><div className="pos-cards">{list.map((p) => <button key={p.pos} type="button" className={`pos-card ${p.free ? "free" : ""}`} disabled={off} onClick={() => onPick(p.pos)}><b className="num">{p.pos}.</b><span>{say(lang, p)}</span></button>)}</div></div>;
}
