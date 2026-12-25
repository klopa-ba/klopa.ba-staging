import "server-only";
import { portalFor } from "@/config/portals";
import { localTime } from "@/core/hours";
import type { Lang } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import { adminLine, customerLine, shopLine, type NewsLine } from "@/ui/news-lines";
import { getAdmin, getCustomer, getMember } from "./access";
import { markMySeen } from "./customer";
import { readMyNews } from "./customer-news";
import { getMyShop } from "./my-shops";
import { markSeen, readNews } from "./overview";
import { markShopSeen, readShopNews } from "./shop-news";

/* The small window under the bell, on all three sides. It shows the newest of the same news as the whole page. */

const SHOWN = 8;
export type LatestNews = { list: (NewsLine & { when: string })[]; /** New ones that did not fit. */ more: number };

/** The bell becomes quiet only when everything new was in the window. Otherwise the rest would never be noticed. Null when nobody may see it. */
export async function readLatest(host: string | null, lang: Lang, slug: string): Promise<LatestNews | null> {
  const portal = portalFor(host), today = localTime(new Date()).day;
  let all: NewsLine[], quiet: () => Promise<unknown>;
  if (portal === "web") {
    const me = await getCustomer();
    if (!me?.ready) return null;
    all = (await readMyNews(me)).map((n) => customerLine(lang, n, today)); quiet = () => markMySeen(me.id);
  } else if (slug) { // a shop, also when Admin looks at it as the shop does
    const me = portal === "admin" ? await getAdmin() : await getMember(), shop = me && (await getMyShop(me.id, slug));
    if (!shop) return null;
    all = (await readShopNews(me.id, shop.id)).map((n) => shopLine(lang, n, `/${portal === "admin" ? "as" : "shop"}/${slug}`, today)); quiet = () => markShopSeen(me.id, shop.id);
  } else {
    const me = portal === "admin" ? await getAdmin() : null;
    if (!me) return null;
    all = (await readNews(me.id)).map((n) => adminLine(lang, n)); quiet = () => markSeen(me.id);
  }
  const more = all.slice(SHOWN).filter((n) => n.fresh).length;
  if (!more && all.some((n) => n.fresh)) await quiet();
  return { list: all.slice(0, SHOWN).map((n) => ({ ...n, when: whenLabel(lang, n.at, today) })), more };
}
