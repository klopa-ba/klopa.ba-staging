import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { localTime, openUntil, WEEK } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { getPublicShop } from "@/server/menu";
import { MenuView } from "@/ui/MenuView";
import { Photo } from "@/ui/Photo";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const instant = false; // read on every visit, so guests never see an old price
export const metadata: Metadata = {};

/** What a guest sees after scanning the QR code. */
export default async function GuestShopPage({ params }: Props) {
  const lang = (await params).lang as Lang;
  return (
    <PortalFrame lang={lang}>
      <Suspense fallback={<p className="muted" role="status">{translator(lang)("app.loading")}</p>}><Shop lang={lang} params={params} /></Suspense>
    </PortalFrame>
  );
}

async function Shop({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), shop = await getPublicShop((await params).slug);
  if (!shop) notFound();
  const now = new Date(), until = openUntil(shop.hours, shop.closedDays.map((c) => c.day), now), today = localTime(now).weekday;
  const description = lang === "en" ? shop.description_en || shop.description_bs : shop.description_bs;
  return (
    <div className="guest">
      <title>{shop.name}</title>
      {shop.cover && <Photo id={shop.cover} size="large" alt="" className="cover" />}
      <div className="row">
        <span className="shop-logo" style={{ background: shop.color }} aria-hidden="true">{shop.logo_text}</span>
        <h1>{shop.name}</h1>
      </div>
      {description && <p>{description}</p>}
      <p>{shop.address}, {shop.city} · <a className="link" href={`tel:${shop.phone.replace(/[^+0-9]/g, "")}`}>{shop.phone}</a></p>
      <details>
        <summary>{!shop.hours.length ? t("hours.missing") : until ? `${t("hours.openNow")} ${until}` : t("hours.closedNow")}</summary>
        <dl className="hours">
          {WEEK.map((d) => {
            const h = shop.hours.find((x) => x.weekday === d), name = t(`day.${d}`);
            return [<dt key={d}>{d === today ? <strong>{name}</strong> : name}</dt>, <dd key={`h${d}`}>{h ? `${h.opens} – ${h.closes}` : t("hours.closed")}</dd>];
          })}
          {shop.closedDays.map((c) => [<dt key={c.day}>{c.day.split("-").reverse().join(".")}.</dt>, <dd key={`c${c.day}`}>{t("hours.closed")}{c.label && `, ${c.label}`}</dd>])}
        </dl>
      </details>
      {shop.daily.length > 0 && <p><Link className="link" href={`/shop/${shop.slug}/daily`}>{t("daily.week")}</Link></p>}
      <MenuView lang={lang} menu={shop.menu.filter((c) => c.dishes.length)} daily={shop.daily.filter((d) => d.weekdays!.includes(today))} dailyTitle={`${t("daily.title")}: ${t(`day.${today as 0}`)}`} />
    </div>
  );
}
