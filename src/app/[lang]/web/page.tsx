import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { readFind } from "@/core/find";
import { openUntil } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import { searchShops } from "@/server/shops";
import { HomeFilters } from "@/ui/HomeFilters";
import { PortalFrame } from "@/ui/PortalFrame";
import { ShopCard } from "@/ui/ShopCard";

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function HomePage({ params, searchParams }: Props) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang}>
      <h1>{t("web.title")}</h1>
      <Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Shops lang={lang} searchParams={searchParams} /></Suspense>
      <p className="box row">{t("apply.question")} <Link href="/register" className="link">{t("apply.title")}</Link></p>
    </PortalFrame>
  );
}

async function Shops({ lang, searchParams }: { lang: Lang; searchParams: Props["searchParams"] }) {
  await connection(); // "open now" needs the time of this visit
  const params = await searchParams, saved = (await cookies()).get("klopa_town")?.value;
  let find = readFind(params, saved), result = await searchShops(find);
  // The remembered town may have no shops any more.
  if (find.town && !result.towns.some((x) => x.id === find.town)) result = await searchShops((find = { ...find, town: "" }));
  const t = translator(lang), now = new Date(), say = (x: { name_bs: string; name_en: string }) => (lang === "en" ? x.name_en || x.name_bs : x.name_bs);
  if (!result.towns.length) return <p className="muted">{t("web.none")}</p>;

  const filtered = Boolean(find.q || find.type || find.service || find.open || find.diets.length);
  const towns = result.towns.map((town) => ({ ...town, shops: result.shops.filter((s) => s.city_id === town.id) })).filter((x) => x.shops.length);
  return (
    <>
      <HomeFilters lang={lang} find={find} text={typeof params.q === "string" ? params.q : ""} towns={result.towns.map((x) => ({ id: x.id, text: x.name }))}
        types={result.types.map((x) => ({ id: x.id, text: say(x) }))} services={result.services.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
      <div className="row">
        <p role="status" className="muted">{result.shops.length ? `${t("home.found")}: ${result.shops.length}` : t("home.nothing")}</p>
        {/* A full load, so that the form is empty too. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        {filtered && <a href="/" className="link">{t("home.clear")}</a>}
      </div>
      {towns.map((town) => (
        <section key={town.id} className="town">
          <h2>{town.name}</h2>
          <ul className="cards">
            {town.shops.map((s) => {
              const until = openUntil(s.hours, s.closedDays, now);
              return (
                <ShopCard key={s.id} shop={s} href={`/shop/${s.slug}`} cover={s.cover}>
                  {s.hours.length > 0 && <p className={until ? "open" : "muted"}>{until ? `${t("hours.openNow")} ${until}` : t("hours.closedNow")}</p>}
                  <p>{lang === "en" ? s.description_en || s.description_bs : s.description_bs}</p>
                  {s.dishes.length > 0 && (
                    <ul className="found">
                      {s.dishes.slice(0, 3).map((d) => <li key={d.id}><a className="link" href={`/shop/${s.slug}#d-${d.id}`}>{say(d)}</a> <span className="price">{formatMoney(d.price)}</span></li>)}
                      {s.dishes.length > 3 && <li className="muted">+ {s.dishes.length - 3}</li>}
                    </ul>
                  )}
                  <ul className="pills">{s.services.map((k) => <li key={k}>{t(`service.${k as "menu"}`)}</li>)}</ul>
                </ShopCard>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
