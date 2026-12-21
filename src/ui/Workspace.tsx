"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter, useSelectedLayoutSegments } from "next/navigation";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { signOutAction } from "@/server/actions";
import { useAction } from "./ActionButton";
import { Icon, type IconName } from "./Icon";
import { Count, Logo, Pill, STATUS_TONE } from "./kit";
import { LanguageSwitch } from "./LanguageSwitch";

type Shop = { slug: string; name: string; status: string; manages: boolean; link: string };
type Item = { href: string; icon: IconName; text: TextKey; n?: number };
type Group = { title?: TextKey; items: (Item | false | undefined)[] };
type Props = { lang: Lang; person: string; role: string; children: ReactNode } &
  ({ portal: "business"; shops: Shop[]; isOwner: boolean } | { portal: "admin"; waiting: number });

/** The frame of Business and Admin: menu on the left, a drawer on phones, and the head with the shop and the account. */
export function Workspace(props: Props) {
  const { lang, person, role, children } = props, t = translator(lang), router = useRouter(), [open, setOpen] = useState(false);
  const slug = useParams<{ slug?: string }>().slug, segments = useSelectedLayoutSegments();
  // On a page without a shop, such as "Accounts", the menu still belongs to the shop that was open before.
  const [last, setLast] = useState(slug);
  if (slug && slug !== last) setLast(slug);
  const shops = props.portal === "business" ? props.shops : [], shop = shops.find((s) => s.slug === (slug ?? last)) ?? shops[0], base = shop && `/shop/${shop.slug}`;
  const inShop = segments[0] === "shop", at = !inShop ? (segments[0] === "new" ? "/" : `/${segments[0] ?? ""}`) : shop ? `${base}${segments[2] ? `/${segments[2]}` : ""}` : "/";

  const groups: Group[] = props.portal === "business" ? [
    { items: [
      shops.length > 1 && { href: "/", icon: "store", text: "shops.mine" },
      shop && { href: base, icon: "grid", text: "nav.overview" },
      shop && { href: `${base}/services`, icon: "qr", text: "services.title" },
    ] },
    { title: "nav.menuGroup", items: [shop && { href: `${base}/menu`, icon: "menu", text: "shop.menu" }, shop && { href: `${base}/daily`, icon: "clock", text: "daily.title" }] },
    { title: "nav.firmGroup", items: [
      shop?.manages && { href: `${base}/settings`, icon: "gear", text: "shop.settings" },
      props.isOwner && { href: "/accounts", icon: "users", text: "accounts.title" },
      props.isOwner && { href: "/activity", icon: "history", text: "log.title" },
    ] },
  ] : [
    { title: "nav.shopsGroup", items: [{ href: "/", icon: "store", text: "shops.objects" }, { href: "/applications", icon: "flag", text: "apply.list", n: props.waiting }] },
    { title: "nav.systemGroup", items: [{ href: "/activity", icon: "history", text: "log.title" }, { href: "/changes", icon: "bell", text: "changes.title" }, { href: "/progress", icon: "check", text: "progress.title" }] },
  ];

  return (
    <div className={`workspace ${open ? "nav-open" : ""}`} id="workspace">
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
              <select id="venue-pick" aria-label={t("nav.pick")} value={shop.slug} onChange={(e) => router.push(`/shop/${e.target.value}`)}>{shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
              {shop.status !== "active" && <Pill tone={STATUS_TONE[shop.status]}>{t(`status.${shop.status}` as TextKey)}</Pill>}
            </>
          ) : <strong>{t("admin.platform")}</strong>}
          <span className="grow" />
          {shop?.status === "active" && <a className="link hide-mobile" href={shop.link} target="_blank" rel="noopener">{t("services.asGuest")}</a>}
          <div className="head-tools"><LanguageSwitch lang={lang} /><Account lang={lang} name={person} sub={role} /></div>
        </header>
        <main className="work-body">
          {shop?.status === "pending" && <p className="notice amber" style={{ marginBottom: 16 }}>{t("shop.waiting")}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}

const COLORS = ["#7c1f4b", "#1f6673", "#35603d", "#6a4c8c", "#8a4b12", "#2f5279"];

/** The round picture in the head that opens a small menu. */
function Account({ lang, name, sub }: { lang: Lang; name: string; sub: string }) {
  const t = translator(lang), box = useRef<HTMLDetailsElement>(null), [run, busy] = useAction(lang);
  useEffect(() => {
    const close = (e: Event) => { if (box.current && (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current.contains(e.target as Node))) box.current.open = false; };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  const face = <span className="avatar" style={{ background: COLORS[[...name].reduce((s, x) => s + x.charCodeAt(0), 0) % COLORS.length] }} aria-hidden="true">{name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>;
  return (
    <details className="account" ref={box}>
      <summary aria-label={`${t("nav.account")}: ${name}`} title={name}>{face}</summary>
      <div className="account-box">
        <div className="row">{face}<div><strong>{name}</strong><br /><small>{sub}</small></div></div>
        <Link href="/password" onClick={() => { box.current!.open = false; }}><Icon name="gear" />{t("password.title")}</Link>
        <button type="button" disabled={busy} onClick={() => run(signOutAction, {})}><Icon name="out" />{t("sign.out")}</button>
      </div>
    </details>
  );
}
