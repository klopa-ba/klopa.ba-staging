"use client";
import { useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { isOpen, orderNo } from "@/core/orders";
import { cashDue } from "@/core/pickup";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import type { FoundOrders } from "@/server/orders";
import { Icon } from "./Icon";
import { Pill, WorkTitle } from "./kit";
import { AtTable, OrderStatus } from "./OrderParts";
import { orderGuest } from "./order-text";
import { OrderWindow } from "./OrderWindows";
import { Segment } from "./Segment";

/** Orders of today and yesterday as a list. A tap opens the order. */
export function RecentOrders({ lang, base, yesterday, found }: { lang: Lang; base: string; yesterday: boolean; found: FoundOrders }) {
  const t = translator(lang), [open, setOpen] = useState<string>(), order = found.orders.find((o) => o.id === open), path = `${base}/recent`;
  const page = (n: number) => `${path}?${yesterday ? "day=yesterday&" : ""}page=${n}`;
  return (
    <>
      <WorkTitle title={t("recent.title")}><Link className="btn light" href={`${base}/orders`}><Icon name="board" />{t("board.title")}</Link></WorkTitle>
      <div className="recent-days"><Segment label={t("order.date")} chosen={yesterday ? "yesterday" : "today"} options={[{ id: "today", text: t("hist.days1"), href: path }, { id: "yesterday", text: t("recent.yesterday"), href: `${path}?day=yesterday` }]} /></div>
      <p className="row between wrap" style={{ marginTop: 14 }}><span>{plural(lang, found.n, "orders")}</span><strong className="num">{fill(t("hist.value"), { n: formatMoney(found.value) })}</strong></p>
      <div className="recent-list">
        {found.orders.map((o) => (
          <button key={o.id} type="button" className="recent-order" aria-haspopup="dialog" onClick={() => setOpen(o.id)}>
            <span><strong className="num">{timeLabel(o.createdAt)} · {orderNo(o.number)}</strong><OrderStatus lang={lang} order={o} /></span>
            <span><span>{orderGuest(lang, o)}</span><strong className="num">{formatMoney(o.total)}</strong></span>
            <span><AtTable lang={lang} order={o} />{!isOpen(o.status) && cashDue(o) && <Pill tone="amber">{t("tile.unpaid")}</Pill>}</span>
          </button>
        ))}
        {!found.orders.length && <p className="muted">{t("recent.none")}</p>}
      </div>
      {found.pages > 1 && <div className="pager"><span>{fill(t("hist.page"), { a: found.page, b: found.pages })}</span><div className="row">{found.page > 1 && <Link className="btn light small" href={page(found.page - 1)}>{t("hist.before")}</Link>}{found.page < found.pages && <Link className="btn light small" href={page(found.page + 1)}>{t("hist.after")}</Link>}</div></div>}
      <Link className="link" href={`${base}/history`}>{t("hist.title")}</Link>
      {order && <OrderWindow lang={lang} branch={order.branch} order={order} shop={order.shop} same={order} onClose={() => setOpen(undefined)} />}
    </>
  );
}
