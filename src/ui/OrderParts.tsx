"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { isAllergy, orderNo } from "@/core/orders";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel, whenLabel } from "@/i18n/when";
import type { OrderView } from "@/server/orders";
import { Icon } from "./Icon";
import { orderDate } from "./order-text";
import { Pill, say, type Tone } from "./kit";

/* Parts of an order that the board, the kitchen, the history and Admin share. */

type Item = OrderView["items"][number];
const STATUS_TONES: Record<string, Tone> = { new: "red", accepted: "blue", preparing: "amber", ready: "green", completed: "", rejected: "red", cancelled: "", noshow: "red" };
export const OrderStatus = ({ lang, order: o }: { lang: Lang; order: { status: string } }) => <Pill tone={STATUS_TONES[o.status]}>{translator(lang)(`col.${o.status}` as TextKey)}</Pill>;
/** Where the order goes: a table, or the customer picks it up, perhaps at a chosen time. */
export const AtTable = ({ lang, order: o, wide }: { lang: Lang; order: { channel?: string; table: string; area?: string; scheduledAt?: number | null }; wide?: boolean }) => o.channel === "pickup" ? <span className={`channel pickup ${wide ? "wide" : ""}`}><Icon name="bag" />{translator(lang)("type.pickup")}{wide && o.scheduledAt ? `, ${fill(translator(lang)("order.for"), { n: whenLabel(lang, o.scheduledAt, localTime(new Date()).day) })}` : ""}</span> : <span className={`channel dinein ${wide ? "wide" : ""}`}><Icon name="table" />{fill(translator(lang)("table.n"), { n: o.table })}{wide && o.area ? `, ${o.area}` : ""}</span>;
/** What differs from the menu: size, what to add (green), what to leave out (red) and the note (yellow). */
export function Changes({ lang, item: i }: { lang: Lang; item: Pick<Item, "without" | "note"> & { options: { name_bs: string; name_en: string; extra?: boolean }[] } }) {
  const sizes = i.options.filter((o) => !o.extra);
  return (
    <>
      {sizes.length > 0 && <span className="mod">{sizes.map((o) => say(lang, o)).join(", ")}</span>}
      {i.options.filter((o) => o.extra).map((o, n) => <span key={n} className="mod add">+ {say(lang, o)}</span>)}
      {i.without.length > 0 && <span className="mod out">− {translator(lang)("dish.without")}: {i.without.map((p) => say(lang, p)).join(", ")}</span>}
      {i.note && <span className="mod say">„{i.note}“</span>}
    </>
  );
}
/** With an allergy in a note, the staff sees the allergens of every dish. */
export const hasAllergy = (o: Pick<OrderView, "note" | "items">) => isAllergy(o.note, ...o.items.map((i) => i.note));
function Allergens({ lang, item: i }: { lang: Lang; item: Item }) {
  const t = translator(lang);
  return i.allergens.length ? <small>{t("menu.allergens")}: {i.allergens.map((a) => t(`allergen.${a}`).toLowerCase()).join(", ")}</small> : null;
}
export function Items({ lang, order: o }: { lang: Lang; order: OrderView }) {
  const allergy = hasAllergy(o);
  return <ul>{o.items.map((i, n) => <li key={n}><b>{i.qty} × {say(lang, i)}</b><Changes lang={lang} item={i} />{allergy && <Allergens lang={lang} item={i} />}</li>)}</ul>;
}
export function OrderNote({ lang, order: o }: { lang: Lang; order: Pick<OrderView, "note" | "items"> }) {
  const allergy = hasAllergy(o);
  if (!o.note) return allergy ? <p className="order-note allergy"><Icon name="flag" /><strong>{translator(lang)("board.allergy")}</strong></p> : null;
  return <p className={`order-note ${allergy ? "allergy" : ""}`}><Icon name={allergy ? "flag" : "edit"} /><span><strong>{translator(lang)(allergy ? "board.allergy" : "order.guest")}:</strong> {o.note}</span></p>;
}
/** Why it was declined, in words. */
export function reasonOf(lang: Lang, o: Pick<OrderView, "reason" | "reasonText">): string {
  if (!o.reason) return "";
  return o.reason === "other" ? o.reasonText : [translator(lang)(`reject.${o.reason}` as TextKey), o.reasonText].filter(Boolean).join(": ");
}

export function Receipt({ lang, order: o, shop }: { lang: Lang; order: OrderView; shop: string }) {
  const t = translator(lang), allergy = hasAllergy(o);
  return (
    <div className="receipt">
      <div className="receipt-head"><strong>{shop}</strong><span className="num">{orderNo(o.number)}</span><small>{orderDate(o.createdAt)}</small></div>
      {o.items.map((i, n) => <div key={n} className="receipt-line"><span>{i.qty} × {say(lang, i)}<small><Changes lang={lang} item={i} /></small>{allergy && <Allergens lang={lang} item={i} />}</span><span className="num">{formatMoney(i.qty * i.unit)}</span></div>)}
      <div className="receipt-total"><span>{t("cart.total")}</span><span className="num">{formatMoney(o.total)}</span></div>
    </div>
  );
}

/** Prints what is inside, and nothing else of the page. The parent takes it away with `onDone`. */
export function Print({ onDone, children }: { onDone: () => void; children: ReactNode }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    document.body.classList.add("printing");
    window.print();
    document.body.classList.remove("printing");
    done.current();
  }, []);
  return createPortal(<div className="print-receipt">{children}</div>, document.body);
}
/** For the kitchen: large letters, no prices. */
export function Slip({ lang, order: o }: { lang: Lang; order: OrderView }) {
  const t = translator(lang), allergy = hasAllergy(o);
  return (
    <div className="order-slip">
      <h2>{o.channel === "pickup" ? t("type.pickup") : fill(t("table.n"), { n: o.table })}</h2>{o.scheduledAt && <p><strong>{fill(t("order.for"), { n: orderDate(o.scheduledAt) })}</strong></p>}<p><strong>{orderNo(o.number)}</strong>, {timeLabel(o.createdAt)}{o.name && <><br />{o.name}</>}</p>
      {o.note && <p className="slip-note">{o.note}</p>}
      {o.items.map((i, n) => <div key={n} className="slip-item"><b>{i.qty} × {say(lang, i)}</b><Changes lang={lang} item={i} />{allergy && <Allergens lang={lang} item={i} />}</div>)}
    </div>
  );
}
export function PrintedReceipt({ lang, order: o, shop }: { lang: Lang; order: OrderView; shop: string }) {
  const t = translator(lang);
  return <><Receipt lang={lang} order={o} shop={shop} /><p>{o.channel === "pickup" ? t("type.pickup") : fill(t("table.n"), { n: o.table })}<br />{o.name}{o.phone && `, ${o.phone}`}{o.note && <><br />„{o.note}“</>}</p><p>{t("hist.notFiscal")}</p></>;
}
