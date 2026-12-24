import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { orderNo } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { myReports } from "@/server/cases";
import { CaseForm } from "@/ui/CaseForms";
import { CasePill, topicText } from "@/ui/CaseItem";
import { SiteFrame } from "@/ui/frames";
import { clock } from "@/ui/RequestHistory";
import { SignInBox } from "@/ui/SignIn";

export const instant = false; // private page: read fresh for each person

/** Report a problem with the platform, and see everything that I reported, to shops and to Klopa. */
export default async function HelpPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang}><title>{t("foot.help")}</title><div className="page narrow"><header className="page-title"><h1>{t("foot.help")}</h1><p className="muted">{t("help.sub")}</p></header><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Help lang={lang} /></Suspense></div></SiteFrame>;
}

async function Help({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), me = await getCustomer(), when = clock(lang);
  if (!me?.ready) return <section className="panel stack"><div><h2>{t("help.signInTitle")}</h2><p className="muted">{t("help.signIn")}</p></div><SignInBox lang={lang} half={me?.half} /></section>;
  const list = await myReports(me.id);
  return (
    <div className="stack">
      <section className="panel stack">
        <div><h2>{t("help.orderTitle")}</h2><p className="sm muted">{t("help.orderText")}</p></div>
        <div><Link className="btn light" href="/orders">{t("orders.mine")}</Link></div>
      </section>
      <section className="panel stack"><div><h2>{t("help.new")}</h2><p className="sm muted">{t("help.klopaText")}</p></div><CaseForm lang={lang} /></section>
      <section className="panel">
        <h2 className="tog-title">{t("help.mine")}</h2>
        {!list.length ? <p className="sm muted">{t("help.none")}</p> : list.map((c) => (
          <article key={c.id} className="review">
            <div className="row between"><strong>{topicText(lang, c.topic, c.klopa)}</strong><CasePill lang={lang} status={c.status} /></div>
            <small>{c.klopa ? t("complaint.sentKlopa") : fill(t("complaint.sentShop"), { n: c.name })} · <span className="num">{when.format(c.at)}</span>{c.order_id && <> · <Link className="link" href={`/order/${c.order_id}`}>{orderNo(c.number!)}</Link></>}</small>
            <p>{c.text}</p>
            {c.resolution && <p className="reply"><strong>{t("case.lastAnswer")}:</strong> {c.resolution}</p>}
          </article>
        ))}
      </section>
    </div>
  );
}
