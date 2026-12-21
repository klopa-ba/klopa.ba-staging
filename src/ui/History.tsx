"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/core/menu";
import { CHANNELS, orderNo, type OrderSearch } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import type { FoundOrders } from "@/server/orders";
import { Icon } from "./Icon";
import { say } from "./kit";
import { AtTable, OrderStatus } from "./OrderParts";
import { orderDate, orderGuest } from "./order-text";
import { OrderWindow } from "./OrderWindows";
import { SearchForm } from "./SearchForm";
import { Choice } from "./Segment";

type Props = { lang: Lang; path: string; find: OrderSearch; found: FoundOrders;
  /** Admin sees the orders of all shops, but only reads them. */
  admin?: boolean; children?: ReactNode };

/** The list of all orders with its filters. The filters are in the web address. */
export function OrderList({ lang, path, find: f, found, admin, children }: Props) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState<string>(), order = found.orders.find((o) => o.id === open), words = Boolean(f.q || f.from || f.to);
  const link = (next: Partial<OrderSearch>) => `${path}?${new URLSearchParams(Object.entries({ ...f, page: 1, ...next }).filter(([k, v]) => v !== "" && !(k === "page" && v === 1) && !(k === "days" && v === 30)).map(([k, v]) => [k, String(v)]))}`;
  return (
    <>
      <div className="filter-bar"><Choice label={t("order.date")} chosen={words ? "" : String(f.days)} options={([1, 7, 30, 0] as const).map((d) => ({ id: String(d), text: t(`hist.days${d}`) }))} onPick={(d) => router.replace(link({ days: Number(d), q: "", from: "", to: "" }), { scroll: false })} />{(words || f.status || f.type || f.city || f.shop || f.days !== 30) && <button type="button" className="link" onClick={() => router.replace(path, { scroll: false })}>{t("home.clear")}</button>}</div>
      <SearchForm key={`${f.days}${words}${f.status}${f.type}`} path={path}>
        {f.days !== 30 && <input type="hidden" name="days" value={f.days} />}
        <input className="input grow" type="search" name="q" defaultValue={f.q} maxLength={60} placeholder={t(admin ? "hist.searchAll" : "hist.search")} aria-label={t("hist.search")} />
        {children}
        <select className="input" name="type" defaultValue={f.type} aria-label={t("order.type")}><option value="">{t("rep.allChannels")}</option>{CHANNELS.map((c) => <option key={c} value={c}>{t(c === "tables" ? "type.dinein" : "type.pickup")}</option>)}</select>
        <select className="input" name="status" defaultValue={f.status} aria-label={t("order.status")}><option value="">{t("hist.all")}</option><option value="live">{t("hist.live")}</option><option value="completed">{t("col.completed")}</option>{(["rejected", "cancelled", "noshow"] as const).map((s) => <option key={s} value={s}>{t(`col.${s}`)}</option>)}</select>
        <label className="row sm">{t("hist.from")} <input className="input" type="date" name="from" defaultValue={f.from} /></label><label className="row sm">{t("hist.to")} <input className="input" type="date" name="to" defaultValue={f.to} /></label>
      </SearchForm>
      {f.q && !f.from && !f.to && <p className="sm muted" style={{ marginBottom: 10 }}>{t("hist.allTime")}</p>}
      <div className="table-wrap"><table>
        <thead><tr><th>{t("order.no")}</th><th>{t("order.date")}</th>{admin && <th>{t("order.shop")}</th>}<th>{t("order.guest")}</th><th>{t("order.type")}</th>{!admin && <th>{t("hist.items")}</th>}<th>{t("order.status")}</th><th className="right">{t("cart.total")}</th></tr></thead>
        <tbody>
          {found.orders.map((o) => {
            const note = o.log.findLast((l) => l.what === "note");
            return (
              <tr key={o.id} className="clickable" onClick={() => setOpen(o.id)}>
                <td><button type="button" className="link">{orderNo(o.number)}</button></td><td className="num">{orderDate(o.createdAt)}</td>
                {admin && <td>{o.shop}<small>{o.city}</small></td>}
                <td>{orderGuest(lang, o)}{o.phone && <small className="num">{o.phone}</small>}{o.same > 0 && <small>{fill(t("hist.same"), { n: o.same })}</small>}</td><td><AtTable lang={lang} order={o} /></td>
                {!admin && <td className="hist-items">{o.items.map((i) => `${i.qty} × ${say(lang, i)}`).join(", ")}{note && <small><Icon name="edit" /> {note.text}</small>}</td>}
                <td><OrderStatus lang={lang} order={o} /></td><td className="right num">{formatMoney(o.total)}</td>
              </tr>
            );
          })}
          {!found.orders.length && <tr><td colSpan={8} className="muted">{t("hist.none")}</td></tr>}
        </tbody>
      </table></div>
      <div className="pager"><span>{fill(t("hist.page"), { a: found.page, b: found.pages })}</span><div className="row">
        <button type="button" className="btn light small" disabled={found.page <= 1} onClick={() => router.replace(link({ page: found.page - 1 }))}>{t("hist.before")}</button><button type="button" className="btn light small" disabled={found.page >= found.pages} onClick={() => router.replace(link({ page: found.page + 1 }))}>{t("hist.after")}</button>
      </div></div>
      {order && <OrderWindow lang={lang} branch={admin ? undefined : order.branch} order={order} shop={order.shop} same={order} onClose={() => setOpen(undefined)} />}
    </>
  );
}
