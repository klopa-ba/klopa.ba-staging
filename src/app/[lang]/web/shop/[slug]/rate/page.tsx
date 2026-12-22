import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { getGuestShop } from "@/server/guest-shop";
import { readShopReviews } from "@/server/reviews";
import { SiteFrame } from "@/ui/frames";
import { Icon } from "@/ui/Icon";
import { VenueLogo } from "@/ui/kit";
import { FeedbackForm, GoogleButton } from "@/ui/Reviews";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const instant = false; // read on every visit, so an old link is never shown

/** "How was it?": a review on Google or a private message. Every guest sees both, as Google wants it. */
export default async function RatePage({ params }: Props) {
  const lang = (await params).lang as Lang;
  return <Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Rate lang={lang} params={params} /></Suspense>;
}

async function Rate({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), shop = await getGuestShop((await params).slug, lang), reviews = shop && (await readShopReviews(shop.id));
  if (!shop || !reviews?.google) notFound();
  const me = await getCustomer();
  return (
    <SiteFrame lang={lang} alone={!shop.listed} at="home">
      <title>{`${t("rate.title")} · ${shop.name}`}</title>
      <div className="page narrow">
        <Link className="back" href={`/shop/${shop.slug}`}><Icon name="back" />{shop.name}</Link>
        <header className="page-title row nowrap"><VenueLogo shop={shop} /><div><h1>{t("rate.title")}</h1><p className="muted">{t("rate.text")}</p></div></header>
        <div className="stack">
          {reviews.link && <section className="panel stack"><div><h2>{t("rate.google")}</h2><p className="muted">{t("rate.googleText")}</p></div><div><GoogleButton lang={lang} slug={shop.slug} link={reviews.link} /></div></section>}
          <FeedbackForm lang={lang} slug={shop.slug} name={me?.ready ? me.name : ""} />
        </div>
      </div>
    </SiteFrame>
  );
}
