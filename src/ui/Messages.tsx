"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Deal } from "@/core/codes";
import { formatAmount, formatMoney } from "@/core/menu";
import { AUDIENCES, better, hasContact, MESSAGE_MAX, totalPrice, unitPrice, validCount, type Audience, type MessagePrice } from "@/core/messages";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { buyMessagesAction, messageBalanceAction, messagePricesAction, muteShopAction, sendMessageAction } from "@/server/actions";
import type { AllMessages } from "@/server/messages";
import { Confirm, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { newId } from "./cart";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Pill, VenueLogo } from "./kit";
import { Modal } from "./Modal";
import { dealText } from "./promo-text";
import { toast } from "./toast";

/* Messages of a shop to its customers, as in js/business/messages.js and js/admin/marketing.js of the prototype. */

type Shop = { id: string; name: string; color: string; logo_text: string };
type NewProps = { lang: Lang; shop: Shop; left: number; counts: Record<Audience, number>; codes: Deal[]; /** The shop is active and this person may send. */ open: boolean; owner: boolean };
const EMPTY = { who: "all" as Audience, title: "", text: "", code: "" };

/** Writes a message and shows it as the customer will see it. */
export function NewMessage({ lang, shop, left, counts, codes, open, owner }: NewProps) {
  const t = translator(lang), router = useRouter(), [m, setM] = useState(EMPTY), [wrong, setWrong] = useState(""), [asking, setAsking] = useState<string>(), [run, busy] = useAction(lang);
  const change = (x: Partial<typeof EMPTY>) => { setM({ ...m, ...x }); setWrong(""); }, count = counts[m.who], code = codes.some((c) => c.code === m.code) ? m.code : "", title = m.title.trim(), text = m.text.trim(), who = plural(lang, count, "customers");
  function check(e: React.FormEvent) {
    e.preventDefault();
    const problem = title.length < 3 ? t("msg.needTitle") : text.length < 5 ? t("msg.needText") : hasContact(`${title} ${text}`) ? t("guard.contact") : "";
    setWrong(problem);
    if (!problem) setAsking(newId()); // a new number for each question, so one answer sends once
  }
  const send = () => run(sendMessageAction, { branch: shop.id, once: asking!, who: m.who, msgTitle: title, msgText: text, msgCode: code }, () => { setAsking(undefined); setM(EMPTY); toast(fill(t("msg.done"), { n: who })); router.refresh(); });
  return (
    <div className="stack">
      <form className="panel stack" onSubmit={check} noValidate>
        <h2>{t("msg.new")}</h2>
        <fieldset className="stack tight"><legend className="label">{t("msg.who")}</legend><div className="radio-cards">{AUDIENCES.map((k) => (
          <label key={k} className="radio-card"><input type="radio" name="who" value={k} checked={m.who === k} onChange={() => change({ who: k })} /><span><strong>{t(`msg.who.${k}`)} ({counts[k]})</strong><br /><small>{t(`msg.hint.${k}`)}</small></span></label>
        ))}</div></fieldset>
        <Field label={t("msg.titleLabel")} name="msgTitle" value={m.title} onChange={(e) => change({ title: e.target.value })} maxLength={50} placeholder={t("msg.titlePh")} autoComplete="off" />
        <TextField label={t("msg.textLabel")} name="msgText" value={m.text} onChange={(e) => change({ text: e.target.value })} maxLength={160} placeholder={t("msg.textPh")} />
        <Select label={t("msg.code")} name="msgCode" value={code} onChange={(e) => change({ code: e.target.value })}><option value="">{t("msg.noCode")}</option>{codes.map((c) => <option key={c.code} value={c.code}>{c.code} ({dealText(lang, c)})</option>)}</Select>
        {wrong && <p className="form-error" role="alert">{wrong}</p>}
        <div className="row between wrap"><button type="submit" className="btn" disabled={!open || !left || !count}><Icon name="send" />{fill(t("msg.send"), { n: who })}</button>{!left && <small className="bad">{t("msg.limit")}{!owner && ` ${t("msg.askOwner")}`}</small>}</div>
      </form>
      <section className="panel stack tight">
        <h2>{t("msg.preview")}</h2>
        <ul className="feed"><li className="new"><div className="feed-main"><span className="feed-ic"><VenueLogo shop={shop} /></span><span className="grow"><strong>{m.title || t("msg.titlePh")}</strong><span className="feed-text">{shop.name}: {m.text || t("msg.textPh")}</span>{code && <Pill tone="amber">{t("code.one")}: {code}</Pill>}</span></div></li></ul>
      </section>
      {asking && (
        <Modal lang={lang} title={fill(t("msg.confirm"), { n: who })} onClose={() => setAsking(undefined)}>
          <p><strong>{title}</strong><br />{text}{code && <><br />{t("code.one")}: {code}</>}</p>
          <p className="sm muted">{fill(t("msg.willLeave"), { n: plural(lang, left - 1, "messages") })}</p>
          <div className="modal-foot"><button type="button" className="btn light" onClick={() => setAsking(undefined)}>{t("app.back")}</button><button type="button" className="btn" disabled={busy} onClick={send}>{t("msg.go")}</button></div>
        </Modal>
      )}
    </div>
  );
}

/** How many are left and, for the owner, how to buy more. `prices` is empty for everybody else. */
export function BuyMessages({ lang, branch, left, prices, open }: { lang: Lang; branch: string; left: number; prices: MessagePrice[]; open: boolean }) {
  const t = translator(lang), router = useRouter(), [typed, setTyped] = useState("10"), [asking, setAsking] = useState<string>(), [run, busy] = useAction(lang), n = Number(typed), ok = validCount(n);
  const head = <div className="row between"><h2>{t("msg.buyTitle")}</h2><Pill tone={left ? "green" : "amber"}>{fill(t("msg.have"), { n: plural(lang, left, "messages") })}</Pill></div>;
  if (!prices.length) return <section className="panel stack">{head}<p className="sm muted">{t("msg.askOwner")}</p></section>;
  const more = ok ? better(prices, n) : undefined, named = plural(lang, n, "messages"), total = ok ? totalPrice(prices, n) : 0;
  const buy = () => run(buyMessagesAction, { branch, once: asking!, howMany: String(n), price: String(total) }, () => { setAsking(undefined); toast(fill(t("msg.bought"), { n: named })); router.refresh(); });
  return (
    <form className="panel stack" onSubmit={(e) => { e.preventDefault(); if (ok) setAsking(newId()); }} noValidate>
      {head}
      <Field label={t("msg.howMany")} name="howMany" type="number" inputMode="numeric" min={1} max={MESSAGE_MAX} value={typed} onChange={(e) => setTyped(e.target.value)} />
      <div><p className="label">{t("msg.priceList")}</p><div className="price-list">{prices.map((p, i) => (
        <button key={p.from} type="button" className={ok && n >= p.from && !(n >= prices[i + 1]?.from) ? "active" : ""} onClick={() => setTyped(String(p.from))}><span>{fill(t("msg.from"), { n: p.from })}</span><b className="num">{formatMoney(p.price)}</b></button>
      ))}</div></div>
      <div className="stack tight" aria-live="polite">
        {ok ? <div className="row between"><span>{named} × {formatMoney(unitPrice(prices, n))}</span><strong className="buy-total num">{formatMoney(total)}</strong></div> : <p className="bad sm">{t("msg.badCount")}</p>}
        {more && <button type="button" className="link" onClick={() => setTyped(String(more))}>{fill(t("msg.better"), { n: plural(lang, more, "messages"), p: formatMoney(totalPrice(prices, more)) })}</button>}
      </div>
      <button type="submit" className="btn" disabled={!open || !ok}>{t("msg.buy")}</button>
      <small>{t("msg.buyNote")}</small>
      {asking && <Confirm lang={lang} title={fill(t("msg.buyAsk"), { n: named })} text={fill(t("msg.buyAskText"), { n: formatMoney(total) })} yes={t("msg.buy")} look="" busy={busy} onYes={buy} onClose={() => setAsking(undefined)} />}
    </form>
  );
}

/** Below a message in the notifications of the customer. */
export function MuteShop({ lang, slug, name, muted }: { lang: Lang; slug: string; name: string; muted: boolean }) {
  const t = translator(lang), [run, busy] = useAction(lang);
  return <button type="button" className="link feed-mute" disabled={busy} onClick={() => run(muteShopAction, { slug, on: String(!muted) }, () => toast(fill(t(muted ? "msg.unmuted" : "msg.muted"), { n: name })))}>{t(muted ? "msg.unmute" : "msg.mute")}</button>;
}

// ---------- Klopa ----------
/** Changes how many messages a shop has, or gives some to a shop that Admin chooses. */
export function BalanceButton({ lang, shop, shops = [] }: { lang: Lang; shop?: AllMessages["shops"][number]; shops?: AllMessages["active"] }) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState(false), title = t(shop ? "mkt.balanceEdit" : "mk.giveMessages"), close = () => setOpen(false);
  return (
    <>
      {shop ? <button type="button" className="icon-btn" title={title} aria-label={`${title}: ${shop.name}`} onClick={() => setOpen(true)}><Icon name="edit" /></button> : <button type="button" className="btn" onClick={() => setOpen(true)}><Icon name="gift" />{title}</button>}
      {open && (
        <Modal lang={lang} title={title} sub={shop?.name} onClose={close}>
          <ActionForm lang={lang} action={messageBalanceAction} button="shop.save" keep onDone={() => { close(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            {shop ? <input type="hidden" name="branch" value={shop.id} /> : <><input type="hidden" name="add" value="1" /><Select label={t("order.shop")} name="branch" defaultValue=""><option value="">{t("camp.pickVenue")}</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name} ({t("mkt.balance").toLowerCase()}: {s.left})</option>)}</Select></>}
            <Field label={t(shop ? "mkt.balance" : "mk.giveHow")} name="balance" type="number" min={0} max={100_000} defaultValue={shop ? shop.left : 5} hint={t("mkt.balanceHint")} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

export function MessagePrices({ lang, prices }: { lang: Lang; prices: MessagePrice[] }) {
  const t = translator(lang);
  return (
    <section className="panel stack">
      <div><h2>{t("plat.messages")}</h2><p className="sm muted">{t("plat.messagesSub")}</p></div>
      <ActionForm lang={lang} action={messagePricesAction} button="shop.save" keep>
        <div className="price-grid two"><b>{t("plat.fromCount")}</b><b>{t("plat.each")}</b>{prices.map((p, i) => [
          <input key={`from${i}`} className="input num" name={`from${i}`} defaultValue={p.from} inputMode="numeric" maxLength={4} autoComplete="off" required aria-label={`${t("plat.fromCount")} ${i + 1}`} />,
          <input key={`each${i}`} className="input num" name={`each${i}`} defaultValue={formatAmount(p.price)} inputMode="decimal" maxLength={8} autoComplete="off" required aria-label={`${t("plat.each")} ${i + 1}`} />,
        ])}</div>
      </ActionForm>
    </section>
  );
}
