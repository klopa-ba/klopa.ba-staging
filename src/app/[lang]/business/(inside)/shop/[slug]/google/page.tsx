import { readFunctions } from "@/server/billing";
import { guestLink } from "@/server/manage-shops";
import { readGoogle } from "@/server/reviews";
import { openShop, type ShopProps } from "@/server/shop-page";
import { fill } from "@/i18n/texts";
import { FunctionOff } from "@/ui/FunctionOff";
import { WorkTitle } from "@/ui/kit";
import { orderDate } from "@/ui/order-text";
import { QrCard } from "@/ui/QrCard";
import { GoogleForm } from "@/ui/Reviews";

export const instant = false; // private page: read fresh for each person

/** The link to the Google reviews of the shop, its QR card, and private messages. */
export default async function GooglePage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true);
  if (!klopa && !(await readFunctions(me.id, shop.id)).google) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="google" owner={role === "owner"} canAsk={!props.as} base={base} />;
  const [g, link] = await Promise.all([readGoogle(me.id, shop.id), guestLink(shop.slug)]), reads = role === "owner" && !props.as && !klopa; // messages are only for the owner
  const kpi = (label: string, value: number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      <WorkTitle title={t("biz.google")} sub={t("rate.sub")} />
      <div className="kpis">
        {kpi(t("rate.seen"), g.seen, t("biz.topNote"))}
        {kpi(t("rate.went"), g.went, g.seen ? fill(t("rate.share"), { n: `${Math.min(100, Math.round((g.went / g.seen) * 100))} %` }) : t("biz.topNote"))}
        {reads && kpi(t("rate.private"), g.month, t("biz.topNote"))}
      </div>
      <div className="grid-2 wide-left">
        <div className="stack">
          <GoogleForm lang={lang} branch={shop.id} link={g.link} remind={g.remind} />
          <section className="panel">
            <div className="panel-head"><div><h2>{t("rate.inbox")}</h2><p>{t("rate.inboxSub")}</p></div></div>
            {g.messages.map((m) => <article key={m.id} className="review"><div className="row between"><strong>{m.name || t("order.guest")}</strong><small>{orderDate(m.at)}</small></div><p>{m.text}</p>{m.phone && <small><a href={`tel:${m.phone.replace(/[^+0-9]/g, "")}`}>{m.phone}</a></small>}</article>)}
            {reads && !g.messages.length && <p className="muted sm">{t("rate.inboxNone")}</p>}
          </section>
        </div>
        <div className="stack">
          <section className="panel stack"><div><h2>{t("rate.card")}</h2><p className="sm muted">{t("rate.cardText")}</p></div><QrCard lang={lang} shop={shop} title={t("rate.title")} text={t("rate.cardScan")} link={`${link}/rate`} />{shop.status === "active" && g.link && <a className="link" href={`${link}/rate`} target="_blank" rel="noopener">{t("rate.preview")}</a>}</section>
          <p className="notice">{t("rate.fair")}</p>
        </div>
      </div>
    </>
  );
}
