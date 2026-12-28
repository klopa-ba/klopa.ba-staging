import Link from "next/link";
import type { AdKind } from "@/core/marketing";
import { translator, type Lang } from "@/i18n/texts";
import { AD_ICON } from "./ad-look";
import { Icon, type IconName } from "./Icon";
import { Count, VenueLogo } from "./kit";

export const MARKETING_TABS = [["home", "chart"], ["requests", "bell"], ["positions", "pin"], ["campaigns", "megaphone"], ["messages", "send"], ["newsletter", "file"], ["rules", "flag"], ["settings", "gear"]] as const satisfies [string, IconName][];
export type MarketingTab = (typeof MARKETING_TABS)[number][0];

/** The tabs of marketing in Admin. Messages and the newsletter have their own pages. */
export function MarketingTabs({ lang, at, waiting }: { lang: Lang; at: MarketingTab; waiting: { asks: number; tries: number } }) {
  const t = translator(lang), n: Partial<Record<MarketingTab, number>> = { requests: waiting.asks, rules: waiting.tries };
  return <nav className="shop-tabs mkt-tabs" aria-label={t("adm.marketing")}><div>{MARKETING_TABS.map(([k, icon]) => <Link key={k} className={`shop-tab ${k === at ? "active" : ""}`} aria-current={k === at ? "page" : undefined} href={k === "messages" || k === "newsletter" ? `/${k}` : k === "home" ? "/marketing" : `/marketing?tab=${k}`}><Icon name={icon} />{t(`mk.tab.${k}`)}<Count n={n[k] ?? 0} /></Link>)}</div></nav>;
}
export const KindTag = ({ lang, kind }: { lang: Lang; kind: AdKind | "messages" }) => <span className="ad-tag"><Icon name={kind === "messages" ? "send" : AD_ICON[kind]} />{translator(lang)(`mk.${kind}`)}</span>;
export const ShopLine = ({ shop, children }: { shop: { shop: string; color: string; logo_text: string }; children: React.ReactNode }) => <><VenueLogo shop={shop} small /><div className="grow"><strong>{shop.shop}</strong><br /><small>{children}</small></div></>;
