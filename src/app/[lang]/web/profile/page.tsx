import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { usesGoogle, usesPassword } from "@/server/account-kind";
import { isBlocked } from "@/server/customer";
import { myOrders } from "@/server/customer-orders";
import { myAddresses, openTowns } from "@/server/delivery";
import { myCards } from "@/server/loyalty";
import { MyAddresses } from "@/ui/Addresses";
import { SiteFrame } from "@/ui/frames";
import { Icon } from "@/ui/Icon";
import { MyPassword } from "@/ui/PasswordForms";
import { ProfileForm } from "@/ui/ProfileForm";
import { SignInBox } from "@/ui/SignIn";
import { StampCard } from "@/ui/StampCard";

export const instant = false; // private page: read fresh for each person

export default async function ProfilePage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang} at="profile"><title>{t("nav.profile")}</title><div className="page narrow"><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Profile lang={lang} /></Suspense></div></SiteFrame>;
}
async function Profile({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), me = await getCustomer();
  if (!me?.ready) return (
    <>
      <h1 className="page-title">{t("guest.signIn")}</h1>
      <div className="stack">
        <section className="panel stack"><div><h2>{t("guest.title")}</h2><p className="muted">{t("guest.text")}</p></div><SignInBox lang={lang} half={me?.half} /></section>
        <section className="panel"><h2>{t("guest.why")}</h2><ul className="ticks">{(["guest.why0", "guest.why1", "guest.why2", "guest.why3"] as const).map((k) => <li key={k}><Icon name="check" />{t(k)}</li>)}</ul></section>
      </div>
    </>
  );
  const [done, blocked, google, addresses, towns, cards] = await Promise.all([myOrders(me.id), isBlocked(me.phoneKey), usesGoogle(me.email), myAddresses(me.id), openTowns(), myCards(me.id)]);
  return (
    <>
      <h1 className="page-title">{t("nav.profile")}</h1>
      {blocked && <p className="notice red" style={{ marginBottom: 16 }}>{t("checkout.blocked")}</p>}
      <div className="kpis"><div className="kpi"><span>{t("profile.orders")}</span><b className="num">{done.filter((o) => o.status === "completed").length}</b></div></div>
      <section className="stack" style={{ marginBottom: 24 }}><div><h2>{t("loy.mine")}</h2><p className="sm muted">{t("loy.mineSub")}</p></div>{cards.length ? <div className="card-grid">{cards.map((c) => <StampCard key={c.card.id} lang={lang} shop={c.shop} program={c.program} card={c.card} />)}</div> : <p className="notice">{t("loy.mineNone")}</p>}</section>
      <div className="stack"><ProfileForm lang={lang} me={{ id: me.id, name: me.name, email: me.email, phone: me.phone, photo: me.photo, offers: me.offers, news: me.news, google }} />{!google && <MyPassword lang={lang} has={await usesPassword(me.email)} />}<MyAddresses lang={lang} list={addresses} towns={towns} /><section className="panel row between wrap"><div className="grow"><h2>{t("foot.help")}</h2><p className="sm muted">{t("help.sub")}</p></div><Link className="btn light" href="/help">{t("help.open")}</Link></section></div>
    </>
  );
}
