"use client";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { REPORT_DAYS } from "@/core/reports";
import { tapShop } from "@/core/together";
import { fill, translator, type Lang } from "@/i18n/texts";
import { Choice } from "./Segment";

/** Which shops and which days are added up. Both stay in one web address, so one does not undo the other. */
export function ShopChoice({ lang, shops, chosen, days, part }: { lang: Lang; shops: { slug: string; name: string }[]; /** Empty: all of them. */ chosen: string[]; days: number; part: "shops" | "days" }) {
  const t = translator(lang), router = useRouter(), [busy, start] = useTransition(), [now, setNow] = useOptimistic({ chosen, days });
  const go = (next: typeof now) => start(() => {
    setNow(next);
    const list = [...(next.chosen.length ? [`shops=${next.chosen.join(",")}`] : []), ...(next.days === 7 ? [] : [`days=${next.days}`])];
    router.replace(`/${list.length ? `?${list.join("&")}` : ""}`, { scroll: false });
  });
  if (part === "days") return <Choice label={t("loy.period")} chosen={String(now.days)} options={REPORT_DAYS.map((d) => ({ id: String(d), text: t(`rep.days${d}`) }))} onPick={(id) => go({ ...now, days: Number(id) })} />;
  return (
    <section className="panel tog-choice" aria-busy={busy}>
      <div className="panel-head wrap"><div><h2>{t("tog.choose")}</h2><p>{t("tog.chooseText")}</p></div><strong className="num" role="status">{fill(t("tog.chosen"), { a: now.chosen.length || shops.length, b: shops.length })}</strong></div>
      <div className="tog-shops" role="group" aria-label={t("tog.choose")}>
        <label className="check"><input type="checkbox" checked={!now.chosen.length} onChange={() => go({ ...now, chosen: [] })} />{t("tog.all")}</label>
        {shops.map((s) => <label key={s.slug} className="check"><input type="checkbox" checked={now.chosen.includes(s.slug)} onChange={() => go({ ...now, chosen: tapShop(now.chosen, s.slug, shops.map((x) => x.slug)) })} />{s.name}</label>)}
      </div>
    </section>
  );
}
