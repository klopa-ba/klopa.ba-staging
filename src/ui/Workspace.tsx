"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter, useSelectedLayoutSegments } from "next/navigation";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { acceptingAction, signOutAction } from "@/server/actions";
import type { ShopFrame } from "@/server/shop-frame";
import { AccountMenu } from "./AccountMenu";
import { useAction } from "./ActionButton";
import { Icon, type IconName } from "./Icon";
import { Count, Logo, Pill, STATUS_TONE } from "./kit";
import { LanguageSwitch } from "./LanguageSwitch";
import { Toggle } from "./Toggle";
import { useLive } from "./useLive";

type Item = { href: string; icon: IconName; text: TextKey; n?: number };
type Group = { title?: TextKey; items: (Item | false | undefined)[] };
type Props = { lang: Lang; person: string; role: string; english: boolean; children: ReactNode } &
  ({ portal: "business"; shops: ShopFrame[]; isOwner: boolean;
    /** Admin looks at this one shop with the eyes of the shop. */
    asShop?: boolean } | { portal: "admin"; waiting: number; reported: number; cases: number; ads: number; suggestions: number; news: { n: number; latest: number } });

/** The frame of Business and Admin: menu on the left, a drawer on phones, and the head with the shop and the account. */
export function Workspace(props: Props) {
  const { lang, person, role, children } = props, t = translator(lang), router = useRouter(), [open, setOpen] = useState(false);
  const slug = useParams<{ slug?: string }>().slug, segments = useSelectedLayoutSegments().flatMap((s) => s.split("/"));
  // On a page without a shop, such as "Accounts", the menu still belongs to the shop that was open before.
  const [last, setLast] = useState(slug);
  if (slug && slug !== last) setLast(slug);
  const shops = props.portal === "business" ? props.shops : [], shop = shops.find((s) => s.slug === (slug ?? last)) ?? shops[0], asShop = props.portal === "business" && props.asShop, base = shop && `/${asShop ? "as" : "shop"}/${shop.slug}`;
  const inShop = segments[0] === "shop", at = asShop ? `${base}${segments[0] ? `/${segments[0]}` : ""}` : !inShop ? (segments[0] === "new" || segments[0] === "companies" ? "/shops" : segments[0] === "messages" ? "/marketing" : `/${segments[0] ?? ""}`) : shop ? `${base}${segments[2] ? `/${segments[2]}` : ""}` : "/shops";
  const page = asShop ? segments[0] ?? "" : inShop ? segments[2] ?? "" : "-", live = useLive(lang, (shop?.serves && (shop.orders || shop.books)) || shop?.drives ? shop.id : undefined, page), newOrders = live?.waiting ?? shop?.newOrders ?? 0, bookings = live?.bookings ?? shop?.waiting ?? 0;
  // The bell is quiet as soon as the page was opened, until something newer arrives.
  const news = props.portal === "admin" ? props.news : shop?.news ?? null, onNews = (props.portal === "admin" ? segments[0] : page) === "notifications", [heard, setHeard] = useState(0);
  if (news && onNews && heard !== news.latest) setHeard(news.latest);
  const unread = news && !onNews && heard !== news.latest ? news.n : 0, bell = unread ? fill(t("feed.newN"), { n: unread }) : t("feed.title");

  const groups: Group[] = props.portal === "business" ? [
    { items: [
      shops.length > 1 && { href: "/", icon: "store", text: "shops.mine" },
      shop && !shop.drives && { href: base, icon: "grid", text: "nav.overview" },
      shop?.orders && { href: `${base}/orders`, icon: "board", text: "board.title", n: newOrders },
      shop?.screens.includes("waiter") && { href: `${base}/waiter`, icon: "table", text: "screen.waiter" },
      shop?.screens.includes("kitchen") && { href: `${base}/kitchen`, icon: "menu", text: "screen.kitchen" },
      (shop?.drives || shop?.screens.includes("driver")) && { href: `${base}/driver`, icon: "bike", text: "screen.driver" },
      shop?.books && { href: `${base}/reservations`, icon: "calendar", text: "service.reservations", n: bookings },
      shop?.delivery && { href: `${base}/delivery`, icon: "map", text: "biz.delivery" },
      shop?.tables && { href: `${base}/tables`, icon: "table", text: "table.title" },
      shop?.orders && { href: `${base}/history`, icon: "history", text: "hist.title" },
      shop && { href: `${base}/services`, icon: "qr", text: "services.title" },
    ] },
    { title: "nav.menuGroup", items: [shop && { href: `${base}/menu`, icon: "menu", text: "shop.menu" }, shop?.daily && { href: `${base}/daily`, icon: "clock", text: "daily.title" }, shop?.languages && { href: `${base}/languages`, icon: "globe", text: "lang.title" }] },
    { title: "nav.growGroup", items: [shop?.promotions && { href: `${base}/promotions`, icon: "percent", text: "biz.promotions" }, shop?.loyalty && { href: `${base}/loyalty`, icon: "gift", text: "biz.loyalty" }, shop?.google && { href: `${base}/google`, icon: "star", text: "biz.google" }, shop?.reviews && { href: `${base}/reviews`, icon: "heart", text: "biz.reviews", n: shop.unanswered }, shop?.complaints && { href: `${base}/complaints`, icon: "flag", text: "biz.complaints", n: shop.complaintsOpen }, shop?.marketing && { href: `${base}/marketing`, icon: "megaphone", text: "mkt.title" }, shop?.messages && { href: `${base}/messages`, icon: "send", text: "msg.title" }] },
    { title: "nav.firmGroup", items: [
      shop?.reports && { href: `${base}/reports`, icon: "chart", text: "biz.reports" },
      shop?.cash && { href: `${base}/cash`, icon: "cash", text: "nav.cash" },
      shop?.owner && { href: `${base}/billing`, icon: "receipt", text: "biz.billing" },
      shop?.manages && { href: `${base}/help`, icon: "edit", text: "help.title" },
      shop?.manages && { href: `${base}/settings`, icon: "gear", text: "shop.settings" },
      props.isOwner && { href: "/accounts", icon: "users", text: "accounts.title" },
      props.isOwner && { href: "/activity", icon: "history", text: "log.title" },
    ] },
  ] : [
    { items: [{ href: "/", icon: "grid", text: "adm.overview" }, { href: "/reports", icon: "chart", text: "net.title" }, { href: "/suggestions", icon: "bulb", text: "nav.suggestions", n: props.suggestions }] },
    { title: "nav.shopsGroup", items: [{ href: "/shops", icon: "store", text: "shops.objects" }, { href: "/applications", icon: "flag", text: "apply.list", n: props.waiting }, { href: "/invoices", icon: "receipt", text: "adm.invoices" }, { href: "/plans", icon: "percent", text: "adm.plans" }] },
    { title: "cust.title", items: [{ href: "/orders", icon: "board", text: "nav.orders" }, { href: "/customers", icon: "users", text: "cust.title", n: props.reported }, { href: "/cases", icon: "flag", text: "case.title", n: props.cases }, { href: "/complaints", icon: "chart", text: "adm.complaints" }] },
    { title: "nav.frontGroup", items: [{ href: "/marketing", icon: "megaphone", text: "adm.marketing", n: props.ads }, { href: "/catalog", icon: "tags", text: "cat.title" }] },
    { title: "nav.systemGroup", items: [{ href: "/accounts", icon: "users", text: "accounts.title" }, { href: "/settings", icon: "gear", text: "plat.title" }, { href: "/activity", icon: "history", text: "log.title" }, { href: "/changes", icon: "flag", text: "changes.title" }, { href: "/progress", icon: "check", text: "progress.title" }] },
  ];

  return (
    <div className={`workspace ${open ? "nav-open" : ""} ${page === "orders" ? "rail" : ""}`} id="workspace">
      <button className="scrim" aria-label={t("photo.close")} tabIndex={-1} onClick={() => setOpen(false)} />
      <aside className="sidebar">
        <Link href="/" aria-label="Klopa"><Logo /></Link>
        <nav className="side-nav" aria-label={t("nav.main")} onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}>
          {groups.map((g, i) => {
            const items = g.items.filter((x) => typeof x === "object");
            return items.length > 0 && [
              g.title && <h2 key={i} className="nav-group">{t(g.title)}</h2>,
              ...items.map((x) => <Link key={x.href} href={x.href} className={x.href === at ? "active" : ""} aria-current={x.href === at ? "page" : undefined} title={t(x.text)}><Icon name={x.icon} /><span>{t(x.text)}</span><Count n={x.n ?? 0} /></Link>),
            ];
          })}
        </nav>
        <div className="side-foot"><strong>{person}</strong><br /><small>{role}</small></div>
      </aside>
      <div>
        <header className="work-head">
          <button type="button" className="icon-btn menu-toggle" aria-label={t("nav.open")} title={t("nav.open")} onClick={() => setOpen(!open)}><Icon name="burger" /></button>
          {shop ? (
            <>
              <select id="venue-pick" aria-label={t("nav.pick")} value={shop.slug} disabled={asShop} onChange={(e) => router.push(`/shop/${e.target.value}`)}>{shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
              {shop.status !== "active" ? <Pill tone={STATUS_TONE[shop.status]}>{t(`status.${shop.status}` as TextKey)}</Pill> : shop.sells && (shop.manages
                ? <Toggle lang={lang} action={acceptingAction} fields={{ branch: shop.id }} on={shop.accepting} name={t("biz.accepting")} yes="biz.accepting" no="biz.paused" /> : !shop.accepting && <Pill tone="amber">{t("biz.paused")}</Pill>)}
            </>
          ) : <strong>{t("admin.platform")}</strong>}
          <span className="grow" />
          {shop?.status === "active" && shop.sells && <Link className="btn small ink" href={`${base}/new`}><Icon name="plus" />{t("entry.title")}</Link>}
          {shop?.status === "active" && <a className="link hide-mobile" href={shop.link} target="_blank" rel="noopener">{t("services.asGuest")}</a>}
          <div className="head-tools"><LanguageSwitch lang={lang} english={props.english} />{news && <Link href={shop ? `${base}/notifications` : "/notifications"} className={`icon-btn bell ${onNews ? "active" : ""}`} aria-label={bell} title={bell} aria-current={onNews ? "page" : undefined}><Icon name="bell" /><Count n={unread} /></Link>}<Account lang={lang} name={person} sub={role} /></div>
        </header>
        <main className="work-body">
          {shop?.status === "pending" && <p className="notice amber" style={{ marginBottom: 16 }}>{t("shop.waiting")}</p>}
          {asShop && <p className="notice amber row between wrap" style={{ marginBottom: 16 }}><span>{fill(t("adm.asText"), { n: shop.name })}</span><Link className="btn light small" href={`/shop/${shop.slug}`}>{t("adm.asBack")}</Link></p>}
          {children}
        </main>
      </div>
    </div>
  );
}

function Account({ lang, name, sub }: { lang: Lang; name: string; sub: string }) {
  const t = translator(lang), [run, busy] = useAction(lang);
  return (
    <AccountMenu label={`${t("nav.account")}: ${name}`} name={name} sub={sub}>
      <Link href="/password"><Icon name="gear" />{t("password.title")}</Link>
      <button type="button" disabled={busy} onClick={() => run(signOutAction, {})}><Icon name="out" />{t("sign.out")}</button>
    </AccountMenu>
  );
}
