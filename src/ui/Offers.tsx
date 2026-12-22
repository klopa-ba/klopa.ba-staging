"use client";
import { useState } from "react";
import Link from "next/link";
import { CODE_KINDS, PLACES, type CodeStatus, type Place } from "@/core/codes";
import type { Zone } from "@/core/delivery";
import type { Program } from "@/core/loyalty";
import { dayPlus } from "@/core/hours";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { codePlaceAction, deleteCodeAction, noticeAction, promoCodeAction } from "@/server/actions";
import type { readPromotions, ShopCode } from "@/server/codes";
import type { Dish } from "@/server/menu";
import { Confirm, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field, Select } from "./Field";
import { Icon } from "./Icon";
import { goalText } from "./loyalty-text";
import { Pill, Price, say, Thumb, type Tone } from "./kit";
import { Modal } from "./Modal";
import { dealRules, dealText, percentText, PLACE_ICON } from "./promo-text";
import { Choice } from "./Segment";
import { toast } from "./toast";
import { ZoneKey } from "./Zones";

const TONE: Record<CodeStatus, Tone> = { on: "green", off: "", ended: "", used: "amber" };
const PlacePill = ({ lang, place }: { lang: Lang; place: Place }) => <span className={`pill place ${place}`}><Icon name={PLACE_ICON[place]} />{translator(lang)(`place.${place}`)}</span>;
const placeOptions = (lang: Lang) => PLACES.map((p) => <option key={p} value={p}>{translator(lang)(`place.${p}`)}</option>);

type Props = { lang: Lang; branch: string; base: string; data: Awaited<ReturnType<typeof readPromotions>>; /** Zones with free delivery. Null: the shop does not deliver. */ free: Zone[] | null; dishes: Dish[]; /** Null: the loyalty programme is off or has not started. */ program: Program | null; /** The page of the programme is there. */ loyalty: boolean };

/** What the shop offers its guests, split by where it works. The shop pays for its own discounts. */
export function Offers({ lang, branch, base, data, free, dishes, program, loyalty }: Props) {
  const t = translator(lang), [place, setPlace] = useState<Place | "">(""), [open, setOpen] = useState<ShopCode | "new">(), [run, busy] = useAction(lang);
  const fits = (p: Place) => !place || place === p, sale = dishes.filter((d) => d.old_price), picks = dishes.filter((d) => d.recommended), codes = data.codes.filter((c) => fits(c.place));
  const all: Place[] = [...data.codes.map((c) => c.place), ...sale.map(() => "both" as const), ...(free?.length ? ["online" as const] : []), ...(program ? [program.earnIn] : []), ...(data.notice.text_bs || data.notice.text_en ? [data.notice.place] : [])], count = (p: Place | "") => all.filter((x) => !p || x === p).length;
  const dish = (d: Dish) => <div key={d.id} className="list-line"><Thumb dish={d} small /><span className="grow"><strong>{say(lang, d)}</strong></span><span className="num"><Price lang={lang} dish={d} /></span></div>;
  const menuLink = <Link className="link" href={`${base}/menu`}>{t("shop.menu")}</Link>;
  return (
    <div className="stack">
      <section className="panel place-bar">
        <div><h2>{t("place.where")}</h2><p className="sm muted">{t(`place.hint.${place || "all"}`)}</p></div>
        <Choice label={t("place.where")} chosen={place} options={[{ id: "", text: `${t("place.all")} (${count("")})` }, ...PLACES.map((p) => ({ id: p, text: `${t(`place.${p}`)} (${count(p)})`, icon: PLACE_ICON[p] }))]} onPick={(p) => setPlace(p as Place)} />
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>{t("promo.title")}</h2><p>{t("promo.sub")}</p></div><button type="button" className="btn" onClick={() => setOpen("new")}><Icon name="plus" />{t("promo.add")}</button></div>
        {!codes.length ? <p className="muted sm">{t("promo.none")}</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t("promo.one")}</th><th>{t("promo.discount")}</th><th>{t("place.where")}</th><th>{t("promo.rules")}</th><th className="right">{t("promo.uses")}</th><th className="right">{t("promo.given")}</th><th>{t("order.status")}</th><th /></tr></thead>
            <tbody>{codes.map((c) => (
              <tr key={c.id}>
                <td><strong className="code-name">{c.code}</strong><small>{t(c.shown ? "promo.public" : "promo.private")}</small></td><td>{dealText(lang, c)}</td>
                <td><select className="input place-pick" aria-label={`${t("place.where")}: ${c.code}`} value={c.place} disabled={busy || c.kind === "delivery"} onChange={(e) => { const next = e.target.value as Place; run(codePlaceAction, { branch, id: c.id, place: next }, () => toast(fill(t("place.saved"), { n: t(`place.${next}`).toLowerCase() }))); }}>{placeOptions(lang)}</select></td>
                <td><small className="wrap-text">{dealRules(lang, c) || "–"}</small></td><td className="right num">{c.uses}{c.limit !== null && `/${c.limit}`}</td><td className="right num">{formatMoney(c.given)}</td><td><Pill tone={TONE[c.status]}>{t(`promo.status.${c.status}`)}</Pill></td>
                <td className="right"><button type="button" className="btn light small" aria-label={`${t("cart.edit")}: ${c.code}`} onClick={() => setOpen(c)}>{t("cart.edit")}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <div className="offer-panels">
        {free && fits("online") && (
          <section className="panel"><div className="panel-head"><h2>{t("free.title")}</h2><PlacePill lang={lang} place="online" /></div>
            {free.map((z) => <div key={z.n} className="list-line"><ZoneKey n={z.n} /><span className="grow">{fill(t("zone.n"), { n: z.n })}</span><strong>{fill(t("free.from"), { n: formatMoney(z.free!) })}</strong></div>)}{!free.length && <p className="muted sm">{t("offer.noFree")}</p>}
            <Link className="link" href={`${base}/delivery`}>{t("offer.freeChange")}</Link></section>
        )}
        {(!program || fits(program.earnIn)) && (
          <section className="panel"><div className="panel-head"><h2>{t("biz.loyalty")}</h2>{program && <PlacePill lang={lang} place={program.earnIn} />}</div>
            <p>{program ? goalText(lang, program) : t("offer.loyaltyOff")}</p>{program && (["earnIn", "useIn"] as const).map((k) => <div key={k} className="list-line"><span className="grow">{t(`loy.${k}`)}</span><PlacePill lang={lang} place={program[k]} /></div>)}
            {loyalty && <Link className="link" href={`${base}/loyalty?tab=rules`}>{t("loy.rules")}</Link>}</section>
        )}
        {fits(data.notice.place) && (
          <section className="panel stack"><div className="panel-head" style={{ margin: 0 }}><div><h2>{t("offer.notice")}</h2><p>{t("offer.noticeSub")}</p></div><PlacePill lang={lang} place={data.notice.place} /></div>
            <ActionForm lang={lang} action={noticeAction} button="shop.save" className="stack" keep>
              <input type="hidden" name="branch" value={branch} />
              <Field label={t("offer.noticeBs")} name="notice" defaultValue={data.notice.text_bs} maxLength={120} required={false} />
              <Field label={t("offer.noticeEn")} name="notice_en" defaultValue={data.notice.text_en} maxLength={120} required={false} />
              <Select key={data.notice.place} label={t("offer.noticeIn")} name="place" defaultValue={data.notice.place}>{placeOptions(lang)}</Select>
            </ActionForm></section>
        )}
        {fits("both") && <section className="panel"><div className="panel-head"><div><h2>{t("offer.sale")}</h2><p>{t("offer.saleSub")}</p></div>{menuLink}</div>{sale.map(dish)}{!sale.length && <p className="muted sm">{t("offer.noSale")}</p>}</section>}
        {fits("both") && <section className="panel"><div className="panel-head"><div><h2>{t("menu.recommendedTitle")}</h2><p>{t("offer.picksSub")}</p></div>{menuLink}</div>{picks.map(dish)}{!picks.length && <p className="muted sm">{t("offer.noPicks")}</p>}</section>}
      </div>
      {open && <CodeWindow lang={lang} branch={branch} today={data.today} place={place || "online"} code={open === "new" ? undefined : open} onClose={() => setOpen(undefined)} />}
    </div>
  );
}

/** A new code, or the rules of one. Its name never changes, because old orders carry it. */
function CodeWindow({ lang, branch, today, place, code: c, onClose }: { lang: Lang; branch: string; today: string; place: Place; code?: ShopCode; onClose: () => void }) {
  const t = translator(lang), [kind, setKind] = useState(c?.kind ?? "percent"), [asking, setAsking] = useState(false), [run, busy] = useAction(lang), money = (n: number | null | undefined) => (n ? formatAmount(n) : "");
  const check = (name: string, on: boolean, label: TextKey) => <label className="check"><input type="checkbox" name={name} defaultChecked={on} />{t(label)}</label>;
  if (asking && c) return <Confirm lang={lang} title={t("promo.deleteTitle")} text={t("promo.deleteText")} yes={t("cat.delete")} busy={busy} onYes={() => run(deleteCodeAction, { branch, id: c.id }, () => { toast(t("promo.deleted")); onClose(); })} onClose={() => setAsking(false)} />;
  return (
    <Modal lang={lang} title={t(c ? "promo.edit" : "promo.add")} onClose={onClose}>
      <ActionForm lang={lang} action={promoCodeAction} button="shop.save" onDone={onClose} keep beside={<>{c && <button type="button" className="btn danger" onClick={() => setAsking(true)}>{t("cat.delete")}</button>}<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button></>}>
        <input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={c?.id ?? ""} />
        {c ? <p className="code-big">{c.code}</p> : <Field label={t("promo.one")} name="promo" hint={t("promo.hint")} maxLength={20} autoComplete="off" style={{ textTransform: "uppercase" }} />}
        <div className="field-row">
          <Select label={t("promo.kind")} name="codeKind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{CODE_KINDS.map((k) => <option key={k} value={k}>{t(`promo.kind.${k}`)}</option>)}</Select>
          {kind === "delivery" ? <p className="notice">{t("promo.deliveryHint")}</p> : kind === "percent" ? <div key="percent" className="field-row"><Field label={t("promo.percent")} name="value" defaultValue={c?.kind === "percent" ? percentText(c.value) : "10"} inputMode="decimal" maxLength={6} /><Field label={t("promo.max")} name="most" defaultValue={money(c?.most)} inputMode="decimal" maxLength={7} required={false} /></div>
            : <Field key="amount" label={t("promo.amount")} name="value" defaultValue={c?.kind === "amount" ? money(c.value) : "5,00"} inputMode="decimal" maxLength={7} />}
        </div>
        {kind !== "delivery" && <fieldset className="stack tight"><legend className="label">{t("place.where")}</legend><div className="radio-cards">{PLACES.map((p) => <label key={p} className="radio-card"><input type="radio" name="place" value={p} defaultChecked={(c?.place ?? place) === p} /><span><strong>{t(`place.${p}`)}</strong><br /><small>{t(`place.hint.${p}`)}</small></span></label>)}</div></fieldset>}
        <div className="field-row">
          <Field label={t("promo.min")} name="min" defaultValue={c ? money(c.min) : "15,00"} inputMode="decimal" maxLength={7} required={false} />
          <Field label={t("promo.until")} name="lastDay" type="date" defaultValue={c ? c.until ?? "" : dayPlus(today, 30)} hint={t("promo.untilHint")} required={false} />
          <Field label={t("promo.limit")} name="limit" type="number" min={1} max={999999} defaultValue={c?.limit ?? ""} hint={t("promo.limitHint")} required={false} />
        </div>
        <div className="checks">{check("once", c?.once ?? true, "promo.once1")}{check("shown", c?.shown ?? true, "promo.openLabel")}{check("loyal", c?.loyal ?? false, "promo.loyal")}{check("active", c?.active ?? true, "promo.active")}</div>
      </ActionForm>
    </Modal>
  );
}
