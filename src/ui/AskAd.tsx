"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { dayPlus } from "@/core/hours";
import { dayOf, MOST_DAYS, positions, startFrom, type AdKind, type Campaign, type Triple } from "@/core/marketing";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { askAdAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import type { BannerLook } from "./Banner";
import { BannerFields } from "./BannerFields";
import { newId } from "./cart";
import { Field, Select } from "./Field";
import { Modal } from "./Modal";
import { chosenOf, PosFree, PosPicker } from "./PosPicker";

type Props = { lang: Lang; shop: { id: string; name: string }; town: string; townName: string; kind: AdKind; slots: number; days: Triple; prices: number[]; taken: Campaign[]; now: number; /** The end of what the shop has in this row now. */ until: number; /** It cannot ask now. */ off: boolean; auto: boolean; banner: Partial<BannerLook> | null };

/** The owner picks a length or a position of one place and asks for it. */
export function AskAd({ lang, shop, town, townName, kind, slots, days, prices, taken, now, until, off, auto, banner }: Props) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState<{ once: string; length: number; pos?: number }>(), first = dayOf(Math.max(now, until)), [day, setDay] = useState(first);
  const wish = (length: number, from: string) => ({ town, branch: "me", kind, days: days[length], want: startFrom(from, now) }), ask = (length: number, pos?: number) => { setDay(first); setOpen({ once: newId(), length, pos }); }, close = () => setOpen(undefined), good = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : first;
  return (
    <>
      <PosFree lang={lang} list={positions(taken, wish(0, dayOf(now)), slots, now)} townName={townName} off={off} onPick={(pos) => ask(0, pos)} />
      {until > now && !off && <p className="sm muted">{fill(t("mkt.startsAt"), { n: first.split("-").reverse().map(Number).join(".") })}.</p>}
      <div className="packages">{days.map((d, n) => <div key={n} className="package"><span>{plural(lang, d, "days")}</span><b className="num">{formatMoney(prices[n])}</b><small>{fill(t("promo.perDay"), { n: formatMoney(Math.round(prices[n] / d)) })}</small><button type="button" className="btn light" disabled={off} aria-label={`${t("pos.choose")}: ${plural(lang, d, "days")}`} onClick={() => ask(n)}>{t("pos.choose")}</button></div>)}</div>
      {open && (
        <Modal lang={lang} title={t(`mkt.kind.${kind}`)} sub={`${shop.name}, ${townName}`} wide={kind === "banner"} onClose={close}>
          <ActionForm lang={lang} action={askAdAction} button="promo.request" said={auto && kind !== "banner" ? "feed.promo.approved" : "promo.sent"} keep onDone={() => { close(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="once" value={open.once} /><input type="hidden" name="adKind" value={kind} /><input type="hidden" name="price" value={prices[open.length]} />
            <div className="field-row">
              <Select label={t("mk.length")} name="length" value={open.length} onChange={(e) => setOpen({ ...open, length: Number(e.target.value) })}>{days.map((d, n) => <option key={n} value={n}>{plural(lang, d, "days")}, {formatMoney(prices[n])}</option>)}</Select>
              <Field label={t("camp.from")} name="start" type="date" value={day} min={dayOf(now)} max={dayPlus(dayOf(now), MOST_DAYS)} onChange={(e) => setDay(e.target.value)} />
            </div>
            <PosPicker lang={lang} all={taken} wish={wish(open.length, good)} slots={slots} now={now} townName={townName} pos={open.pos} onPick={(pos) => setOpen({ ...open, pos: chosenOf(positions(taken, wish(open.length, good), slots, now), pos).pos })} />
            {kind === "banner" && <><h3>{t("ban.design")}</h3><BannerFields lang={lang} start={banner ?? { title_bs: shop.name }} /></>}
            <p className="sm muted">{t(kind === "banner" ? "ban.askNote" : "pos.askNote")} {t("mkt.boughtNote")}</p>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
