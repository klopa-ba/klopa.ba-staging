import { Suspense } from "react";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { listShops } from "@/server/shops";
import { PortalFrame } from "@/ui/PortalFrame";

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
        <li key={s.id} className="card">
          <span className="shop-logo" style={{ background: s.color }} aria-hidden="true">{s.logo_text}</span>
          <div>
            <h2>{s.name}</h2>
            <p className="muted">{s.address}, {s.city}</p>
            <p>{lang === "en" ? s.description_en || s.description_bs : s.description_bs}</p>
            <ul className="pills">{s.services.map((k) => <li key={k}>{t(`service.${k}`)}</li>)}</ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
