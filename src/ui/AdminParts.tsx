"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { markSeenAction } from "@/server/actions";
import { Count } from "./kit";

/** Remembers that the notifications were opened. */
export function Seen() {
  useEffect(() => { void markSeenAction(); }, []);
  return null;
}

const TABS: [string, TextKey][] = [["", "tab.overview"], ["services", "setup.title"], ["package", "tab.package"], ["functions", "mod.functions"], ["data", "tab.data"], ["crm", "tab.crm"]];
const PAGES: [string, TextKey][] = [["settings", "shop.settings"], ["menu", "shop.menu"], ["daily", "daily.title"]];

/** Tabs of one shop: what Klopa keeps about it, and the shop's own pages. */
export function ShopTabs({ lang, slug, name, asked, plans }: { lang: Lang; slug: string; name: string; asked: boolean; /** Requests about the subscription that wait. */ plans: number }) {
  const t = translator(lang), at = useSelectedLayoutSegment() ?? "";
  const tab = ([page, text]: [string, TextKey]) => <Link key={page} className={`shop-tab ${page === at ? "active" : ""}`} aria-current={page === at ? "page" : undefined} href={`/shop/${slug}${page && `/${page}`}`}>{t(text)}{page === "services" && <Count n={Number(asked)} />}{page === "package" && <Count n={plans} />}</Link>;
  return <nav className="shop-tabs" aria-label={name}><div>{TABS.map(tab)}</div><div><b>{t("tab.content")}</b>{PAGES.map(tab)}</div></nav>;
}
