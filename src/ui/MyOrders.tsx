import Link from "next/link";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { isOpen, orderNo, type Status } from "@/core/orders";
import { outcomeOf } from "@/core/pickup";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import type { MyOrder } from "@/server/customer-orders";
import { Extras } from "./CartView";
import { FeeLines } from "./OrderParts";
import { Pill, say, VenueLogo, type Tone } from "./kit";
import { OrderAgain } from "./OrderAgain";
import { ReviewButton } from "./Reviews";
import { orderDate } from "./order-text";

const TONE: Record<Status, Tone> = { new: "amber", accepted: "blue", preparing: "blue", ready: "green", delivering: "blue", completed: "green", rejected: "red", unfulfilled: "red", cancelled: "", noshow: "red" };
export const StatusPill = ({ lang, order: o }: { lang: Lang; order: Parameters<typeof outcomeOf>[0] & { status: Status; workflow: string } }) => <Pill tone={TONE[o.status]}>{translator(lang)(`col.${o.workflow === "simple" && ["accepted", "preparing", "ready", "delivering"].includes(o.status) ? "inprogress" : outcomeOf(o)}` as TextKey)}</Pill>;

/** Why there was no food, in the words of the customer's language: what the shop wrote, or what went wrong on the side of the customer. */
export const reasonText = (lang: Lang, o: { status?: string; reason: string | null; reasonText: string; issueType?: string | null }) => (o.issueType && o.issueType !== "other" ? translator(lang)(`ended.${o.issueType}` as TextKey) : o.reason && o.reason !== "other" ? [translator(lang)(`reject.${o.reason}` as TextKey), o.reasonText].filter(Boolean).join(": ") : o.reasonText);

export function MyOrders({ lang, list }: { lang: Lang; list: MyOrder[] }) {
  const t = translator(lang), today = localTime(new Date()).day, live = list.filter((o) => isOpen(o.status)), past = list.filter((o) => !isOpen(o.status));
  const card = (o: MyOrder) => (
    <article key={o.id} className="panel order-card">
      <VenueLogo shop={o.shop} />
      <div className="grow" style={{ minWidth: 180 }}>
        <div className="row wrap"><h3><Link href={`/order/${o.id}`}>{o.shop.name}</Link></h3><StatusPill lang={lang} order={o} />{o.channel === "tables" && <span className="channel dinein">{t("type.dinein")}</span>}{o.channel === "delivery" && <span className="channel delivery">{t("type.delivery")}</span>}</div>
        <p className="sm muted">{o.items.map((i) => `${i.qty} × ${say(lang, i)}`).join(", ")}</p>
        <p className="sm"><strong className="num">{formatMoney(o.total)}</strong> <span className="muted">{whenLabel(lang, o.createdAt, today)}</span></p>
      </div>
      <div className="row wrap">{o.status === "completed" && !o.stars && <ReviewButton lang={lang} order={o.id} shop={o.shop.name} look="light small" />}{!isOpen(o.status) && o.shop.active && <OrderAgain lang={lang} order={o.id} shop={o.shop} look="small" />}<Link className={`btn small ${isOpen(o.status) ? "" : "light"}`} href={`/order/${o.id}`}>{t(isOpen(o.status) ? "orders.track" : "orders.details")}</Link></div>
    </article>
  );
  return (
    <>
      {live.length > 0 && <section className="stack"><h2>{t("orders.live")}</h2>{live.map(card)}</section>}
      {past.length > 0 && <section className="stack" style={{ marginTop: 28 }}><h2>{t("orders.past")}</h2>{past.map(card)}</section>}
    </>
  );
}

export function MyReceipt({ lang, order: o }: { lang: Lang; order: MyOrder }) {
  const t = translator(lang);
  return (
    <div className="receipt">
      <div className="receipt-head"><strong>{o.shop.name}</strong><span className="num">{orderNo(o.number)}</span><small>{orderDate(o.createdAt)}</small></div>
      {o.items.map((i, n) => <div key={n} className="receipt-line"><span>{i.qty} × {say(lang, i)}<small><Extras lang={lang} options={i.options} without={i.without} note={i.note} /></small></span><span className="num">{formatMoney(i.qty * i.unit)}</span></div>)}
      <FeeLines lang={lang} order={o} />
      <div className="receipt-total"><span>{t(o.channel === "tables" ? "cart.total" : "cart.cashTotal")}</span><span className="num">{formatMoney(o.total)}</span></div>
      {o.channel === "delivery" && <p className="sm">{o.address}{o.addressNote && `, ${o.addressNote}`}</p>}
      {o.note && <p className="sm">„{o.note}“</p>}
    </div>
  );
}
