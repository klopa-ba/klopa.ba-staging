import { Suspense } from "react";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { listShops } from "@/server/shops";
import { PortalFrame } from "@/ui/PortalFrame";
import { ShopCard } from "@/ui/ShopCard";

export default async function HomePage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang}>
      <h1>{t("web.title")}</h1>
      <Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Shops lang={lang} /></Suspense>
    </PortalFrame>
  );
}

async function Shops({ lang }: { lang: Lang }) {
  await connection(); // read on every visit, not while the app is built
  const t = translator(lang), shops = await listShops();
  if (!shops.length) return <p className="muted">{t("web.none")}</p>;
  return (
    <ul className="cards">
      {shops.map((s) => (
        <ShopCard key={s.id} shop={s} href={`/shop/${s.slug}`}>
          <p>{lang === "en" ? s.description_en || s.description_bs : s.description_bs}</p>
          <ul className="pills">{s.services.map((k) => <li key={k}>{t(`service.${k}`)}</li>)}</ul>
        </ShopCard>
      ))}
    </ul>
  );
}
