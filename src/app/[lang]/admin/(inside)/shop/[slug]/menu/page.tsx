import type { ShopProps } from "@/server/shop-page";
import { ShopEmbed } from "@/ui/WorkTitle";
import Page from "@/app/[lang]/business/(inside)/shop/[slug]/menu/page";

export const instant = false; // private page: read fresh for each person

/** The same page as in the Business portal, so Klopa can help a shop. */
export default function AdminMenuPage(props: ShopProps) {
  return <ShopEmbed><Page {...props} /></ShopEmbed>;
}
