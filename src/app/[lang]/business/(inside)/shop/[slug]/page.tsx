import Link from "next/link";
import { redirect } from "next/navigation";
import { localTime } from "@/core/hours";
import { canHost, canServe } from "@/core/accounts";
import { openZones } from "@/core/delivery";
import { takesOrders } from "@/core/find";
import { formatMoney } from "@/core/menu";
import { isOpen } from "@/core/orders";
import { avgText } from "@/core/reviews";
import { fill, plural, type TextKey } from "@/i18n/texts";
import { pauseServiceAction } from "@/server/actions";
import { readFunctions } from "@/server/billing";
import { bookingsAhead } from "@/server/bookings";
import { getArea } from "@/server/delivery";
import { guestLink } from "@/server/manage-shops";
import { getCover, getDaily, getHours, getMenu } from "@/server/menu";
import { readToday } from "@/server/orders";
import { readOpens } from "@/server/reports";
import { readRating } from "@/server/reviews";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { Icon } from "@/ui/Icon";
import { Pill, say, WorkTitle } from "@/ui/kit";
import { Available } from "@/ui/MenuEditor";
import { orderGuest, orderTitle } from "@/ui/order-text";
import { AtTable, OrderStatus } from "@/ui/OrderParts";

export const instant = false; // private page: read fresh for each person

/** The dashboard: orders and reservations of today, the menu, the hours and what is still missing. */
export default async function ShopPage(props: ShopProps) {
  const { me, lang, t, shop, role, manages, base } = await openShop(props);
  // A driver works on one screen only.
  if (role === "driver" && shop.services.includes("delivery")) redirect(`${base}/driver`);
  const [menu, daily, { hours, closedDays }, cover, area, link, ahead, sold, rating, opens, functions] = await Promise.all([getMenu(me.id, shop.id), getDaily(me.id, shop.id), getHours(me.id, shop.id), getCover(me.id, shop.id), manages && shop.services.includes("delivery") ? getArea(me.id, shop.id) : null, guestLink(shop.slug), bookingsAhead(me.id, [shop.id]), canServe(role) && takesOrders(shop) ? readToday(me.id, shop.id) : null, manages && takesOrders(shop) ? readRating(me.id, shop.id) : null, manages && shop.services.includes("menu") ? readOpens(me.id, shop.id) : null, manages ? readFunctions(me.id, shop.id) : null]);
  const now = localTime(new Date()), dishes = menu.flatMap((c) => c.dishes), today = daily.filter((d) => d.weekdays!.includes(now.weekday)), off = [...dishes, ...today].filter((d) => !d.available);
  const h = closedDays.some((c) => c.day === now.day) ? undefined : hours.find((x) => x.weekday === now.weekday);
  const steps: [TextKey, boolean, string][] = [["shop.menu", dishes.length > 0, "menu"], ["hours.title", hours.length > 0, "settings"], ["dash.description", Boolean(shop.description_bs), "settings"], ["photo.cover", Boolean(cover), "settings"], ...(area ? [["setup.zones", openZones(area).length > 0, "delivery"] as [TextKey, boolean, string]] : [])];
  const books = canHost(role) && shop.services.includes("reservations"), waiting = ahead.filter((b) => b.waiting).length, coming = ahead.filter((b) => b.today && !b.waiting);
  const running: ["reservations" | "tables" | "pickup" | "delivery", string, "calendar" | "table" | "bag" | "bike"][] = [...(books ? [["reservations", "reservations", "calendar"] as const] : []), ...(sold && shop.services.includes("tables") ? [["tables", "orders", "table"] as const] : []), ...(sold && shop.services.includes("pickup") ? [["pickup", "orders", "bag"] as const] : []), ...(sold && shop.services.includes("delivery") ? [["delivery", "orders", "bike"] as const] : [])].map((x) => [...x]);
  const open = sold?.open.filter((o) => isOpen(o.status)) ?? [], calls = open.filter((o) => o.kind !== "order").length, most = Math.max(1, ...(sold?.top.map((x) => x.n) ?? []));
  const number = (label: TextKey, value: string | number, note: string) => <div className="kpi"><small>{t(label)}</small><strong className="num">{value}</strong><small>{note}</small></div>;
  return (
    <>
      <WorkTitle title={t("nav.overview")}>{functions?.reports && <Link className="btn light" href={`${base}/reports`}><Icon name="chart" />{t("biz.reports")}</Link>}<Link className={`btn ${sold ? "light" : ""}`} href={`${base}/menu`}><Icon name="menu" />{t("shop.menu")}</Link>{sold && <Link className="btn" href={`${base}/orders`}><Icon name="board" />{t("board.title")}</Link>}</WorkTitle>
      <section className="panel mix-summary shop-card">
        <div>
          <h2>{shop.name}</h2>
          <div className="row wrap">{shop.services.map((s) => <Pill key={s} tone="green">{t(`service.${s}`)}</Pill>)}</div>
          <p className="sm muted">{t(shop.listed ? "services.market" : "shops.link")} · {shop.address}, {shop.city}{opens !== null && ` · ${t("mix.opens")}: ${opens}`}</p>
        </div>
        <div className="row wrap">
          {manages && <Link className="btn light small" href={`${base}/settings`}>{t("shop.settings")}</Link>}
          {shop.status === "active" && <a className="btn light small" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}
          <Link className="btn light small" href={`${base}/services`}>{t("services.title")}</Link>
        </div>
      </section>
      {(sold || rating || books) && (
        <div className="kpis">
          {sold && number("biz.today", sold.orders, fill(t("biz.liveNow"), { n: open.length - calls }))}
          {sold && number("biz.value", formatMoney(sold.value), t("biz.valueNote"))}
          {sold && shop.services.includes("tables") && number("biz.calls", calls, t("board.waiting"))}
          {rating && number("biz.rating", rating.n ? `${avgText(lang, rating.avg)} ★` : "–", plural(lang, rating.n, "reviews"))}
          {books && number("floor.todayBookings", coming.length, waiting ? fill(t("book.waitingN"), { n: waiting }) : plural(lang, coming.reduce((n, b) => n + b.guests, 0), "guests"))}
        </div>
      )}
      <div className="kpis quiet">
        {number("dash.dishes", dishes.length, plural(lang, menu.length, "categories"))}
        {number("dash.off", off.length, off.slice(0, 2).map((d) => say(lang, d)).join(", ") || "–")}
        {number("dash.daily", today.length, today.slice(0, 2).map((d) => say(lang, d)).join(", ") || t("daily.none"))}
        {number("dash.hours", h ? `${h.opens}–${h.closes}` : t("hours.closed"), t(`day.${now.weekday as 0}`))}
      </div>
      <div className="grid-2 wide-left">
        <div className="stack">
          {sold && (
            <section className="panel">
              <div className="panel-head"><h2>{t("biz.live")}</h2><Link className="link" href={`${base}/orders`}>{t("board.title")}</Link></div>
              {open.slice(0, 6).map((o) => <div key={o.id} className="list-line"><strong>{orderTitle(lang, o)}</strong><span className="grow">{o.kind === "order" && orderGuest(lang, o)}</span>{o.kind === "order" && <AtTable lang={lang} order={o} />}<OrderStatus lang={lang} order={o} />{o.kind === "order" && <span className="num">{formatMoney(o.total)}</span>}</div>)}
              {!open.length && <p className="muted sm">{t("biz.noLive")}</p>}
            </section>
          )}
          {running.length > 0 && (
            <section className="panel">
              <div className="panel-head"><h2>{t("dash.services")}</h2></div>
              {running.map(([service, page, icon]) => {
                const paused = shop.paused.includes(service);
                return <div key={service} className="list-line"><Icon name={icon} /><Link className="grow strong" href={`${base}/${page}`}>{t(`service.${service}`)}</Link><Pill tone={paused ? "amber" : "green"}>{t(paused ? "book.paused" : "dash.running")}</Pill>
                  {manages && <ActionButton lang={lang} action={pauseServiceAction} fields={{ branch: shop.id, service, on: String(paused) }} label={paused ? "book.resume" : "book.pause"} about={t(`service.${service}`)} look="light small" />}</div>;
              })}
            </section>
          )}
          <section className="panel">
            <div className="panel-head"><h2>{t("dash.offList")}</h2><Link className="link" href={`${base}/menu`}>{t("shop.menu")}</Link></div>
            {off.map((d) => <div key={d.id} className="list-line"><span className="grow"><strong>{say(lang, d)}</strong></span><Available lang={lang} id={d.id} name={say(lang, d)} available={d.available} /></div>)}
            {!off.length && <p className="muted sm">{t("dash.allOn")}</p>}
          </section>
        </div>
        <div className="stack">
          {sold && (
            <section className="panel">
              <div className="panel-head"><div><h2>{t("biz.top")}</h2><p>{t("biz.topNote")}</p></div></div>
              {sold.top.length ? <div className="hbars" role="group" aria-label={t("biz.top")}>{sold.top.map((x) => <div key={x.name_bs} className="hbar"><span>{say(lang, x)}</span><span className="track"><i style={{ width: `${(x.n / most) * 100}%` }} /></span><b className="num">{x.n}</b></div>)}</div> : <p className="muted sm">–</p>}
            </section>
          )}
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>{t("dash.ready")} <small>{steps.filter((s) => s[1]).length}/{steps.length}</small></h2>
            {steps.map(([label, ok, page]) => {
              const line = <><span className={`feed-ic ${ok ? "green" : "amber"}`}><Icon name={ok ? "check" : "edit"} /></span><span className="grow">{t(label)}</span>{!ok && manages && <span className="link">{t("dash.do")}</span>}</>;
              return manages ? <Link key={label} className={`list-line setup ${ok ? "ok" : ""}`} href={`${base}/${page}`}>{line}</Link> : <div key={label} className="list-line">{line}</div>;
            })}
          </section>
        </div>
      </div>
    </>
  );
}
