import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { z } from "zod";
import { localTime } from "@/core/hours";
import { inVenue } from "@/core/loyalty";
import { formatMoney } from "@/core/menu";
import { isOpen, orderNo } from "@/core/orders";
import { readyAt, stepIndex, stepsOf, trackKey } from "@/core/pickup";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel, whenLabel } from "@/i18n/when";
import { getReadyCustomer } from "@/server/access";
import { cancelMyOrderAction } from "@/server/actions";
import { myOrder } from "@/server/customer-orders";
import { getProgram, myCard } from "@/server/loyalty";
import { ActionButton } from "@/ui/ActionButton";
import { ComplaintButton } from "@/ui/CaseForms";
import { CasePill } from "@/ui/CaseItem";
import { SiteFrame } from "@/ui/frames";
import { Icon } from "@/ui/Icon";
import { Empty } from "@/ui/kit";
import { MyReceipt } from "@/ui/MyOrders";
import { reasonText } from "@/ui/order-reason";
import { OrderAgain } from "@/ui/OrderAgain";
import { StampCard } from "@/ui/StampCard";
import { ReviewButton } from "@/ui/Reviews";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: string; id: string }> };

/** How far an order is. Only the customer who sent it can open the page. */
export default async function OrderPage({ params }: Props) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang} at="orders"><title>{t("orders.mine")}</title><Suspense fallback={<p className="page muted" role="status">{t("app.loading")}</p>}><Order lang={lang} params={params} /></Suspense></SiteFrame>;
}

async function Order({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), id = z.uuid().safeParse((await params).id), me = await getReadyCustomer(), o = me && id.success ? await myOrder(me.id, id.data) : null;
  if (!o) return <div className="page narrow"><Empty title={t("track.goneTitle")} text={t("track.goneText")}><Link className="btn" href="/orders">{t("orders.mine")}</Link></Empty></div>;
  const now = new Date().getTime(), live = isOpen(o.status), at = stepIndex(o), bad = at < 0, table = o.channel === "tables", ready = readyAt(o, o.usual, now), left = o.items.some((i) => i.dish && !o.missing.includes(i.dish)), simple = o.workflow === "simple";
  const program = !bad && (table || o.stamped) ? await getProgram(o.shop.id) : null, loyal = program && (o.stamped || inVenue(program)) && <StampCard lang={lang} shop={o.shop} program={program} card={await myCard(me!.id, o.shop.id)} />;
  const word = (s: string) => t(`track.step.${s === "completed" ? (table ? "served" : o.channel === "delivery" ? "delivered" : "pickedUp") : s === "preparing" && simple ? "inprogress" : s}` as TextKey);
  return (
    <div className="page">
      <Link className="back" href="/orders"><Icon name="back" />{t("orders.mine")}</Link>
      <section className="track-head">
        <p>{orderNo(o.number)}, {o.shop.name}{table && `, ${fill(t("table.n"), { n: o.table })}`}</p>
        <h1 role="status">{t(o.failedRide ? "track.now.failedRide" : `track.now.${trackKey(o)}` as TextKey)}</h1>
        {live && !o.failedRide && <><p>{t(table ? "track.etaTable" : o.channel === "delivery" ? "track.etaDelivery" : "track.etaPickup")}</p><div className="eta num">{o.scheduledAt ? whenLabel(lang, ready, localTime(new Date(now)).day) : timeLabel(ready)}</div></>}
        {bad && reasonText(lang, o) && <p>{t("order.reason")}: {reasonText(lang, o)}</p>}
      </section>
      <div className="two-col" style={{ marginTop: 20 }}>
        <div className="stack">
          {bad ? (
            <>
              <p className="notice">{t("track.notCharged")}{o.rewardBack && ` ${t("loy.back")}`}</p>
              {o.missing.length > 0 && o.shop.active && <section className="panel row between wrap"><div className="grow"><h2>{t(left ? "track.missingTitle" : "track.missingOther")}</h2><p className="sm muted">{t(left ? "track.missingText" : "track.missingAll")}</p></div>{left ? <OrderAgain lang={lang} order={o.id} shop={o.shop} label="track.missingGo" /> : <Link className="btn" href={`/shop/${o.shop.slug}`}>{t("shop.menu")}</Link>}</section>}
            </>
          ) : (
            <section className="panel"><ol className="timeline">
              {stepsOf(o).map((s, i) => {
                const done = i < at || o.status === "completed", here = i === at && !done, when = o.steps[s] ?? (simple && s === "preparing" ? o.steps.accepted : undefined);
                return <li key={s} className={done ? "done" : here ? "now" : ""} aria-current={here ? "step" : undefined}><span className="dot">{done && <Icon name="check" />}</span><span>{word(s)}</span><span className="num sm">{(done || here) && when ? timeLabel(when) : ""}</span></li>;
              })}
            </ol></section>
          )}
          {o.failedRide && <p className="notice amber">{t("track.failedRide")}</p>}
          {live && (table ? <p className="notice">{t("table.payText")}</p> : <div className="cash-box"><Icon name="cash" /><div><strong>{fill(t("track.prepare"), { n: formatMoney(o.total) })}</strong><p className="sm">{o.changeFrom ? fill(t("track.change"), { n: formatMoney(o.changeFrom), c: formatMoney(o.changeFrom - o.total) }) : t(o.channel === "delivery" ? "checkout.cashRide" : "checkout.cashText")}</p></div></div>)}
          {live && !table && <p className="sm muted">{o.channel === "delivery" ? <>{t("track.toAddress")} <strong>{o.address}</strong>{o.addressNote && `, ${o.addressNote}`}</> : <>{t("checkout.pickupAt")} <strong>{o.shop.address}</strong></>}</p>}
          {o.stamped && loyal && <p className="notice green row"><Icon name="gift" />{t("loy.gotStamp")}</p>}{loyal}
          {o.status === "completed" && (o.stars ? <p className="notice green">{t("review.thanks")}</p> : <section className="panel row between wrap"><div className="grow"><h2>{t("review.ask")}</h2><p className="sm muted">{fill(t("review.askText"), { n: o.shop.name })}</p></div><ReviewButton lang={lang} order={o.id} shop={o.shop.name} /></section>)}
          {o.status === "completed" && o.shop.google && <section className="panel row between wrap"><div className="grow"><h2>{t("rate.google")}</h2><p className="sm muted">{t("rate.short")}</p></div><Link className="btn light" href={`/shop/${o.shop.slug}/rate`}><Icon name="star" />{t("rate.go")}</Link></section>}
          {[o.complaint && { ...o.complaint, title: t(`complaint.${o.complaint.subject}`), to: fill(t("complaint.sentShop"), { n: o.shop.name }) }, o.toKlopa && { ...o.toKlopa, title: t("complaint.outside"), to: t("complaint.sentKlopa") }].filter((c) => c !== null).map((c) => (
            <section key={c.to} className="panel"><div className="row between"><h2>{t("complaint.yours")}</h2><CasePill lang={lang} status={c.status} /></div><p className="sm muted">{c.to}</p><p className="sm" style={{ marginTop: 8 }}>{c.title}: {c.text}</p>{c.resolution && <p className="reply" style={{ marginTop: 10 }}><strong>{t("case.lastAnswer")}:</strong> {c.resolution}</p>}</section>
          ))}
          <div className="row wrap">
            {o.status === "new" && <ActionButton lang={lang} action={cancelMyOrderAction} fields={{ id: o.id }} label="track.cancel" look="danger" said="track.cancelled" ask={{ title: t("track.cancelTitle"), text: t("track.cancelText") }} />}
            {!live && !o.missing.length && o.shop.active && <OrderAgain lang={lang} order={o.id} shop={o.shop} />}
            {o.status !== "cancelled" && <ComplaintButton lang={lang} order={o.id} number={orderNo(o.number)} shop={o.shop.name} sent={{ shop: Boolean(o.complaint), klopa: Boolean(o.toKlopa) }} />}
            <span className="sm muted row"><Icon name="phone" /><a href={`tel:${o.shop.phone.replace(/[^+0-9]/g, "")}`}>{o.shop.phone}</a></span>
          </div>
        </div>
        <aside><MyReceipt lang={lang} order={o} /></aside>
      </div>
    </div>
  );
}
