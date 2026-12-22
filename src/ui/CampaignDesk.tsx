"use client";
import { createContext, use, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { dayPlus } from "@/core/hours";
import { AD_KINDS, dayOf, endOf, MOST_DAYS, plusDays, priceOf, startFrom, untilOf, type AdKind, type AdList, type Campaign } from "@/core/marketing";
import { formatAmount } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { saveCampaignAction } from "@/server/actions";
import type { AdCampaign, AdShop } from "@/server/marketing";
import { ActionForm } from "./ActionForm";
import { BannerFields } from "./BannerFields";
import { newId } from "./cart";
import { Field, Select } from "./Field";
import { Icon, type IconName } from "./Icon";
import { Modal } from "./Modal";
import { PosPicker } from "./PosPicker";

/* Admin: one form for a new campaign, a change, and "approve with changes". */

type Data = { lang: Lang; now: number; list: AdList; towns: { id: string; name: string }[]; shops: Pick<AdShop, "id" | "name" | "city_id" | "blocked" | "listed">[]; campaigns: AdCampaign[] };
type Start = { id?: string; shop?: string; town?: string; kind?: AdKind; pos?: number; day?: string; gift?: boolean };
const Desk = createContext<(start: Start) => void>(() => {});

export function CampaignDesk({ children, ...data }: Data & { children: ReactNode }) {
  const [open, setOpen] = useState<Start & { once: string }>();
  return <Desk value={(start) => setOpen({ ...start, once: newId() })}>{children}{open && <CampaignForm key={open.once} {...data} start={open} onClose={() => setOpen(undefined)} />}</Desk>;
}

/** Opens the form. With `small` only the icon is shown. */
export function CampaignButton({ lang, start, label, look = "", icon, small, about, off, children, tip }: { lang: Lang; start: Start; label: TextKey; look?: string; icon?: IconName; small?: boolean; about?: string; off?: boolean; tip?: string;
  /** Other content than the text, for example a bar in the plan. */ children?: ReactNode }) {
  const open = use(Desk), text = translator(lang)(label), name = about ? `${text}: ${about}` : text;
  return <button type="button" className={small ? "icon-btn" : `btn ${look}`} disabled={off} title={tip ?? (small ? name : undefined)} aria-label={about || small ? name : undefined} onClick={() => open(start)}>{icon && <Icon name={icon} />}{children ?? (!small && text)}</button>;
}
/** A bar in the six week plan. A campaign that is over cannot be opened. */
export function PlanBar({ id, look, style, tip, live, children }: { id: string; look: string; style: React.CSSProperties; tip: string; live: boolean; children: ReactNode }) {
  const open = use(Desk);
  return <button type="button" className={`plan-bar ${look}`} style={style} title={tip} aria-label={tip} aria-disabled={!live} onClick={() => { if (live) open({ id }); }}><span>{children}</span></button>;
}

function CampaignForm({ lang, now, list, towns, shops, campaigns, start, onClose }: Data & { start: Start & { once: string }; onClose: () => void }) {
  const t = translator(lang), router = useRouter(), old = campaigns.find((c) => c.id === start.id), live: Campaign[] = campaigns.flatMap((c) => (c.campaign && !c.campaign.stopped ? [c.campaign] : [])), editing = old?.campaign ?? null, started = Boolean(editing && editing.from <= now), today = dayOf(now);
  const [town, setTown] = useState(old?.town ?? shops.find((s) => s.id === start.shop)?.city_id ?? start.town ?? towns[0]?.id ?? ""), [shop, setShop] = useState(old?.branch ?? start.shop ?? ""), [kind, setKind] = useState<AdKind>(old?.kind ?? start.kind ?? "featured");
  const [days, setDays] = useState(String(old?.days ?? list.days[start.gift ? 0 : 1])), [pos, setPos] = useState(old?.pos ?? start.pos);
  const [day, setDay] = useState(() => { const from = dayOf(Math.max(now, editing?.from ?? old?.want ?? 0, shop && !old ? untilOf(live, shop, kind, now) : 0)); return start.day && start.day > from ? start.day : from; });
  const priced = (k: AdKind, n: string, at: string) => { const i = list.days.indexOf(Number(n)); return i < 0 ? null : formatAmount(priceOf(list, k, i, at)); };
  const [price, setPrice] = useState(start.gift ? "0,00" : old ? formatAmount(old.price) : priced(kind, days, town) ?? ""), billed = Boolean(editing && old?.billed);
  /** The price follows the price list when the number of days is in it. */
  const follow = (k: AdKind, n: string, at: string) => { const next = priced(k, n, at); if (next !== null && !billed && !start.gift) setPrice(next); };
  const n = Number(days), whole = Number.isInteger(n) && n >= 1 && n <= MOST_DAYS ? n : 1, want = started ? now : startFrom(/^\d{4}-\d{2}-\d{2}$/.test(day) ? day : today, now);
  const to = started && editing && old ? Math.max(now + 1, endOf({ to: plusDays(editing.from, whole) + editing.to - plusDays(editing.from, old.days), pausedAt: editing.pausedAt }, now)) : undefined;
  const choices = shops.filter((s) => s.city_id === town && s.listed && !s.blocked), names = new Map(shops.map((s) => [s.id, s.name])), last = old?.banner ?? campaigns.find((c) => c.branch === shop && c.banner)?.banner;
  return (
    <Modal lang={lang} title={t(!old ? "camp.new" : editing ? "camp.edit" : "mk.change")} sub={old && `${old.shop}, ${old.townName}`} wide={kind === "banner"} onClose={onClose}>
      <ActionForm lang={lang} action={saveCampaignAction} button={!old ? "camp.create" : editing ? "shop.save" : "admin.approve"} keep onDone={() => { onClose(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <input type="hidden" name="campaign" value={old?.id ?? ""} /><input type="hidden" name="once" value={start.once} />{old && <input type="hidden" name="adKind" value={kind} />}{started && <input type="hidden" name="start" value={dayOf(editing!.from)} />}{billed && <input type="hidden" name="adPrice" value={price} />}
        {!old && <div className="field-row">
          <Select label={t("admin.city")} value={town} onChange={(e) => { setTown(e.target.value); setShop(""); setPos(undefined); follow(kind, days, e.target.value); }}>{towns.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
          <Select label={t("order.shop")} name="shop" value={shop} onChange={(e) => setShop(e.target.value)}><option value="">{t("camp.pickVenue")}</option>{choices.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </div>}
        <Select label={t("mk.place")} name={old ? undefined : "adKind"} value={kind} disabled={Boolean(old)} onChange={(e) => { const k = e.target.value as AdKind; setKind(k); setPos(undefined); follow(k, days, town); }}>{AD_KINDS.map((k) => <option key={k} value={k}>{t(`mkt.kind.${k}`)}</option>)}</Select>
        <div className="field-row">
          <Field label={t("camp.from")} name={started ? undefined : "start"} type="date" value={started ? dayOf(editing!.from) : day} min={today} max={dayPlus(today, MOST_DAYS)} disabled={started} hint={started ? t("camp.started") : undefined} onChange={(e) => setDay(e.target.value)} />
          <Field label={t("camp.days")} name="adDays" type="number" min={1} max={MOST_DAYS} value={days} hint={fill(t("camp.daysHint"), { n: list.days.join(", ") })} onChange={(e) => { setDays(e.target.value); follow(kind, e.target.value, town); }} />
        </div>
        <PosPicker lang={lang} all={live} wish={{ town, branch: shop, kind, days: whole, want, to, skip: editing ? [editing.id] : [] }} slots={list.places[kind].slots} now={now} townName={towns.find((x) => x.id === town)?.name ?? old?.townName ?? ""} pos={pos} onPick={setPos} names={names} />
        {kind === "banner" && <div><h3 className="spaced">{t("ban.design")}</h3><BannerFields key={old ? "" : shop} lang={lang} start={last ?? { title_bs: names.get(shop) ?? "" }} /></div>}
        <Field label={`${t("mkt.paid")} (KM)`} name={billed ? undefined : "adPrice"} value={price} inputMode="decimal" maxLength={8} disabled={billed} hint={t(billed ? "camp.billed" : "camp.priceHint")} autoComplete="off" onChange={(e) => setPrice(e.target.value)} />
        <Field label={t("camp.note")} name="adNote" defaultValue={old?.note} maxLength={80} required={false} hint={t("camp.noteHint")} autoComplete="off" />
      </ActionForm>
    </Modal>
  );
}
