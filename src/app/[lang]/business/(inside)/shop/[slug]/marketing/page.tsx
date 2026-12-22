import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { fill, plural } from "@/i18n/texts";
import { readFunctions } from "@/server/billing";
import { readShopMarketing, type ShopMarketing } from "@/server/marketing";
import { readShopMessages } from "@/server/messages";
import { openShop, type ShopProps } from "@/server/shop-page";
import { AD_ICON } from "@/ui/ad-look";
import { AskAd } from "@/ui/AskAd";
import { BannerBox } from "@/ui/Banner";
import { FunctionOff } from "@/ui/FunctionOff";
import { Icon } from "@/ui/Icon";
import { Pill, WorkTitle, type Tone } from "@/ui/kit";
import { dateText, orderDate } from "@/ui/order-text";

export const instant = false; // private page: read fresh for each person
const TONE: Record<string, Tone> = { pending: "amber", approved: "green", rejected: "red" };

/** Paid places on the home page. The owner asks, Klopa approves. A manager sees the results without prices. */
export default async function MarketingPage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true), owner = role === "owner";
  if (!klopa && !(await readFunctions(me.id, shop.id)).marketing) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="marketing" owner={owner} canAsk={!props.as} base={base} />;
  const [m, messages] = await Promise.all([readShopMarketing(me.id, shop.id), readShopMessages(me.id, shop.id)]), number = new Intl.NumberFormat(lang === "en" ? "en-GB" : "bs");
  const state = ({ live: c, waiting }: ShopMarketing["kinds"][number]) => (m.blocked ? <Pill>{t("mkt.off")}</Pill> : c ? (c.state === "active" ? <Pill tone="green">{fill(t("mkt.until"), { p: c.pos, n: dateText(c.end) })}</Pill> : c.state === "paused" ? <Pill tone="amber">{t("camp.paused")}</Pill> : <Pill tone="blue">{fill(t("mkt.starts"), { p: c.pos, n: dateText(c.from) })}</Pill>) : waiting ? <Pill tone="amber">{t("promo.pending")}</Pill> : <Pill>{t("mkt.off")}</Pill>);
  return (
    <>
      <WorkTitle title={t("mkt.title")} sub={t("mkt.sub")} />
      <div className="stack">
        {m.blocked && <p className="notice red">{t("mkt.blocked")}</p>}
        {!m.blocked && !owner && !klopa && <p className="notice">{t("mkt.onlyOwner")}</p>}
        {m.kinds.map((k) => (
          <section key={k.kind} className="panel ad-kind">
            <div className="panel-head"><div className="row top nowrap"><span className="feed-ic amber"><Icon name={AD_ICON[k.kind]} /></span><div><h2>{t(`mkt.kind.${k.kind}`)}{k.kind === "banner" && <> <Pill tone="amber">Premium</Pill></>}</h2><p>{fill(t(`mkt.text.${k.kind}`), { n: m.townName })}</p></div></div>{state(k)}</div>
            {!k.fits && (k.kind === "delivery" || k.kind === "deals") && <p className="notice amber">{t(`mkt.need.${k.kind}`)} <Link className="link" href={`${base}/${k.kind === "delivery" ? "delivery" : "menu"}`}>{t(k.kind === "delivery" ? "biz.delivery" : "shop.menu")}</Link></p>}
            {k.banner && (k.live || k.waiting) && <div className="banner-mine"><BannerBox lang={lang} paid banner={k.banner} /></div>}
            {k.waiting && <p className="sm">{fill(t("mkt.waitingFor"), { n: plural(lang, k.waiting.days, "days"), p: k.waiting.pos })}</p>}
            {k.result.views > 0 && <p className="sm ad-result">{fill(t("mkt.result30"), { v: number.format(k.result.views), c: number.format(k.result.clicks), o: k.result.orders, m: formatMoney(k.result.value) })}</p>}
            {!k.selling ? <p className="notice">{t("mkt.notSold")}</p> : k.prices && <AskAd lang={lang} shop={shop} town={m.town} townName={m.townName} kind={k.kind} slots={k.slots} days={m.days} prices={k.prices} taken={m.taken} now={m.now} until={k.live?.end ?? 0} off={!m.asks || !k.fits || Boolean(k.waiting)} auto={m.auto} banner={k.banner} />}
          </section>
        ))}
        <section className="panel row between wrap"><div className="row top nowrap"><span className="feed-ic amber"><Icon name="send" /></span><div><h2>{t("mkt.kind.messages")}</h2><p className="sm muted">{t("mkt.text.messages")}</p></div></div><span className="row"><Pill tone={messages.left ? "green" : ""}>{fill(t("msg.have"), { n: plural(lang, messages.left, "messages") })}</Pill><Link className="btn light" href={`${base}/messages`}>{t("msg.title")}</Link></span></section>
        <div className="grid-2">
          {m.bought !== null && <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mkt.billAds")}</h2><div className="list-line"><span className="grow">{t("bill.ads")}</span><strong className="num">{formatMoney(m.bought)}</strong></div><Link className="link" href={`${base}/billing`}>{t("mkt.months")}</Link><small style={{ display: "block", marginTop: 12 }}>{t("promo.payNote")}</small></section>}
          <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mkt.rules")}</h2><ul className="rules"><li>{t("mkt.rule1")}</li>{m.alertRules.on && <li>{fill(t("mkt.rule2"), { n: plural(lang, m.alertRules.days, "days"), c: m.alertRules.cut })}</li>}<li>{t("mkt.rule3")}</li><li>{t("mkt.rule4")}</li></ul></section>
        </div>
        {m.alerts.length > 0 && <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mk.alerts")}</h2>{m.alerts.map((a) => <div key={a.id} className="list-line"><span className="grow">{t(a.kind === "delivery" ? "alert.favDelivery" : "alert.favSale")}</span><small>{orderDate(a.at)}</small><strong>{plural(lang, a.n, "customers")}</strong></div>)}</section>}
        <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("promo.history")}</h2>
          {m.history.map((r) => <div key={r.id} className="list-line"><span className="grow"><strong>{t(`mkt.kind.${r.kind}`)}</strong><br /><small>{[plural(lang, r.days, "days"), fill(t("pos.n"), { n: r.pos }), r.price === null ? "" : r.price ? formatMoney(r.price) : t("camp.gift"), r.from && r.to ? `${dateText(r.from)} – ${dateText(r.to)}` : ""].filter(Boolean).join(", ")}{r.reason && <><br />{r.reason}</>}</small></span><small>{dateText(r.at)}</small><Pill tone={r.state === "stopped" ? "red" : TONE[r.status]}>{r.state === "stopped" ? t("camp.stopped") : t(`promo.${r.status}`)}</Pill></div>)}
          {!m.history.length && <p className="muted sm">{t("common.nothing")}</p>}
        </section>
      </div>
    </>
  );
}
