"use client";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { REPORT_DAYS } from "@/core/reports";
import { tapShop } from "@/core/together";
import { translator, type Lang } from "@/i18n/texts";
import { Chip } from "./Chip";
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
    <div className="chips spaced" role="group" aria-label={t("tog.choose")} aria-busy={busy}>
      <Chip on={!now.chosen.length} onClick={() => go({ ...now, chosen: [] })}>{t("tog.all")}</Chip>
      {shops.map((s) => <Chip key={s.slug} on={now.chosen.includes(s.slug)} onClick={() => go({ ...now, chosen: tapShop(now.chosen, s.slug, shops.map((x) => x.slug)) })}>{s.name}</Chip>)}
    </div>
  );
}
