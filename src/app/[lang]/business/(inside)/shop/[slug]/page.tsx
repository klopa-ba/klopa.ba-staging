import Link from "next/link";
import { localTime } from "@/core/hours";
import { canHost } from "@/core/accounts";
import { fill, plural, type TextKey } from "@/i18n/texts";
import { pauseServiceAction } from "@/server/actions";
import { bookingsAhead } from "@/server/bookings";
import { guestLink } from "@/server/manage-shops";
import { getCover, getDaily, getHours, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { Icon } from "@/ui/Icon";
import { Pill, say, WorkTitle } from "@/ui/kit";
import { Available } from "@/ui/MenuEditor";

export const instant = false; // private page: read fresh for each person

/** The dashboard. It grows with orders and reservations; now it shows the menu, the hours and what is still missing. */
export default async function ShopPage(props: ShopProps) {
  const { me, lang, t, shop, role, manages, base } = await openShop(props);
  const [menu, daily, { hours, closedDays }, cover, link, ahead] = await Promise.all([getMenu(me.id, shop.id), getDaily(me.id, shop.id), getHours(me.id, shop.id), getCover(me.id, shop.id), guestLink(shop.slug), bookingsAhead(me.id, [shop.id])]);
  const now = localTime(new Date()), dishes = menu.flatMap((c) => c.dishes), today = daily.filter((d) => d.weekdays!.includes(now.weekday)), off = [...dishes, ...today].filter((d) => !d.available);
  const h = closedDays.some((c) => c.day === now.day) ? undefined : hours.find((x) => x.weekday === now.weekday);
  const steps: [TextKey, boolean, string][] = [["shop.menu", dishes.length > 0, "menu"], ["hours.title", hours.length > 0, "settings"], ["dash.description", Boolean(shop.description_bs), "settings"], ["photo.cover", Boolean(cover), "settings"]];
  const books = canHost(role) && shop.services.includes("reservations"), waiting = ahead.filter((b) => b.waiting).length, coming = ahead.filter((b) => b.today && !b.waiting), paused = shop.paused.includes("reservations");
  const number = (label: TextKey, value: string | number, note: string) => <div className="kpi"><small>{t(label)}</small><strong className="num">{value}</strong><small>{note}</small></div>;
  return (
    <>
      <section className="panel mix-summary">
        <div>
          <h2>{shop.name}</h2>
          <div className="row wrap">{shop.services.map((s) => <Pill key={s} tone="green">{t(`service.${s}`)}</Pill>)}</div>
          <p className="sm muted">{t(shop.listed ? "services.market" : "shops.link")} · {shop.address}, {shop.city}</p>
        </div>
        <div className="row wrap">
          {manages && <Link className="btn light small" href={`${base}/settings`}>{t("shop.settings")}</Link>}
          {shop.status === "active" && <a className="btn light small" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}
          <Link className="btn small" href={`${base}/services`}>{t("services.title")}</Link>
        </div>
      </section>
      <WorkTitle title={t("nav.overview")}><Link className="btn" href={`${base}/menu`}><Icon name="menu" />{t("shop.menu")}</Link></WorkTitle>
      <div className="kpis">
        {books && number("floor.todayBookings", coming.length, waiting ? fill(t("book.waitingN"), { n: waiting }) : plural(lang, coming.reduce((n, b) => n + b.guests, 0), "guests"))}
        {number("dash.dishes", dishes.length, `${menu.length} ${t("menu.category").toLowerCase()}`)}
        {number("dash.off", off.length, off.slice(0, 2).map((d) => say(lang, d)).join(", ") || "–")}
        {number("dash.daily", today.length, today.slice(0, 2).map((d) => say(lang, d)).join(", ") || t("daily.none"))}
        {number("dash.hours", h ? `${h.opens}–${h.closes}` : t("hours.closed"), t(`day.${now.weekday as 0}`))}
      </div>
      <div className="grid-2 wide-left">
        {books && (
          <section className="panel">
            <div className="panel-head"><h2>{t("dash.services")}</h2><Link className="link" href={`${base}/reservations`}>{t("service.reservations")}</Link></div>
            <div className="list-line"><Icon name="calendar" /><strong className="grow">{t("service.reservations")}</strong><Pill tone={paused ? "amber" : "green"}>{t(paused ? "book.paused" : "dash.running")}</Pill>
              {manages && <ActionButton lang={lang} action={pauseServiceAction} fields={{ branch: shop.id, service: "reservations", on: String(paused) }} label={paused ? "book.resume" : "book.pause"} about={t("service.reservations")} look="light small" />}</div>
          </section>
        )}
        <section className="panel">
          <div className="panel-head"><h2>{t("dash.offList")}</h2><Link className="link" href={`${base}/menu`}>{t("shop.menu")}</Link></div>
          {off.map((d) => <div key={d.id} className="list-line"><span className="grow"><strong>{say(lang, d)}</strong></span><Available lang={lang} id={d.id} name={say(lang, d)} available={d.available} /></div>)}
          {!off.length && <p className="muted sm">{t("dash.allOn")}</p>}
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>{t("dash.ready")} <small>{steps.filter((s) => s[1]).length}/{steps.length}</small></h2>
          {steps.map(([label, ok, page]) => {
            const line = <><span className={`feed-ic ${ok ? "green" : "amber"}`}><Icon name={ok ? "check" : "edit"} /></span><span className="grow">{t(label)}</span>{!ok && manages && <span className="link">{t("dash.do")}</span>}</>;
            return manages ? <Link key={label} className={`list-line setup ${ok ? "ok" : ""}`} href={`${base}/${page}`}>{line}</Link> : <div key={label} className="list-line">{line}</div>;
          })}
        </section>
      </div>
    </>
  );
}
