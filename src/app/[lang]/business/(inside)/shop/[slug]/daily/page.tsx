import { localTime } from "@/core/hours";
import { guestLink } from "@/server/manage-shops";
import { getDaily, getGroups, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { DailyEditor } from "@/ui/DailyEditor";
import { QrCard } from "@/ui/QrCard";

export const instant = false; // private page: read fresh for each person

export default async function DailyPage(props: ShopProps) {
  const { me, lang, t, shop, manages } = await openShop(props), [daily, menu, groups, link] = await Promise.all([getDaily(me.id, shop.id), getMenu(me.id, shop.id), getGroups(me.id, shop.id), guestLink(shop.slug)]);
  return (
    <DailyEditor lang={lang} branch={shop.id} manages={manages} today={localTime(new Date()).weekday} daily={daily} menu={menu.filter((c) => c.dishes.length)} groups={groups}>
      <section className="panel stack"><div><h2>{t("shop.qr")}</h2><p className="sm muted">{t("daily.link")}</p></div><QrCard lang={lang} shop={shop} title={t("daily.title")} text={t("daily.card")} link={`${link}/daily`} /></section>
    </DailyEditor>
  );
}
