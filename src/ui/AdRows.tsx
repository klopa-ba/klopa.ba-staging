"use client";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import type { AdKind } from "@/core/marketing";
import { translator, type Lang } from "@/i18n/texts";
import { countSeenAction } from "@/server/actions";
import { AD_ICON } from "./ad-look";
import { Icon } from "./Icon";
import { freshSeen, keepVia } from "./via";

const count = (what: "views" | "clicks", places: string[]) => { const data = new FormData(); data.set("what", what); data.set("places", places.join(",")); void countSeenAction(data); };

/** Counts every paid place on the page once per visit. */
export function AdsSeen({ places }: { places: string[] }) {
  const list = places.join(",");
  useEffect(() => { const fresh = freshSeen(list.split(",").filter(Boolean)); if (fresh.length) count("views", fresh); }, [list]);
  return null;
}

/** A link of a paid place. An order in this shop later remembers which place brought the customer. */
export const AdLink = ({ slug, kind, ...link }: { slug: string; kind: AdKind; className: string; style?: React.CSSProperties; children: ReactNode }) => (
  <Link href={`/shop/${slug}`} {...link} onClick={() => { keepVia(slug, kind); count("clicks", [`${slug}:${kind}`]); }} />
);

/** One row of the home page that slides sideways. */
export function AdRow({ lang, kind, children }: { lang: Lang; kind: Exclude<AdKind, "banner">; children: ReactNode }) {
  const t = translator(lang), row = useRef<HTMLDivElement>(null), name = t(`home.row.${kind}`), brand = kind === "brand";
  return (
    <section className={`section ad-row ${kind}`}>
      <div className="section-head"><h2><Icon name={AD_ICON[kind]} />{name}</h2>{brand ? <small>{t("home.ad")}</small> : (
        <span className="row nowrap"><small>{t("home.ad")}</small><span className="slide-arrows">{[-1, 1].map((to) => <button key={to} type="button" className="icon-btn" aria-label={`${t(to < 0 ? "app.back" : "home.next")}: ${name}`} onClick={() => row.current!.scrollBy({ left: to * row.current!.clientWidth * 0.8, behavior: "smooth" })}>{to < 0 ? "‹" : "›"}</button>)}</span></span>
      )}</div>
      <div ref={row} className={brand ? "brands" : "slides"} tabIndex={0} role="region" aria-label={name}>{children}</div>
    </section>
  );
}
