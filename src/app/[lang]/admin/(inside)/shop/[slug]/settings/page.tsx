import type { ShopProps } from "@/server/shop-page";
import { ShopEmbed } from "@/ui/WorkTitle";
import Page from "@/app/[lang]/business/(inside)/shop/[slug]/settings/page";

export const instant = false; // private page: read fresh for each person

/** The same page as in the Business portal, so Klopa can help a shop. */
export default function AdminSettingsPage(props: ShopProps) {
  return <ShopEmbed><Page {...props} /></ShopEmbed>;
}
