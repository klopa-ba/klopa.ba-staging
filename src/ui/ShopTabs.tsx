import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";

type Tab = "" | "/menu" | "/daily" | "/settings" | "/qr";

export function ShopTabs({ lang, shop, manages, active }: { lang: Lang; shop: { slug: string; name: string }; manages: boolean; active: Tab }) {
  const t = translator(lang);
  const tabs: [Tab, string][] = [["", shop.name], ["/menu", t("shop.menu")], ["/daily", t("daily.title")], ...(manages ? [["/settings", t("shop.settings")] as [Tab, string]] : []), ["/qr", t("shop.qr")]];
  return <nav className="tabs" aria-label={shop.name}>{tabs.map(([path, name]) => <Link key={path} href={`/shop/${shop.slug}${path}`} aria-current={path === active ? "page" : undefined}>{name}</Link>)}</nav>;
}
