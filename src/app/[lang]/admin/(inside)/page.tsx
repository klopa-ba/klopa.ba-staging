import Link from "next/link";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { listMyShops } from "@/server/my-shops";
import { ShopCard } from "@/ui/ShopCard";

export const instant = false; // private page: read fresh for each person

export default async function AdminPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), t = translator((await params).lang), shops = await listMyShops(me.id);
  return (
    <>
      {!me.protected && <p className="message error">{t("protect.title")}: <Link href="/protect" className="link">{t("protect.start")}</Link></p>}
      <h1>{t("shops.all")}</h1>
      <ul className="cards">
        {shops.map((s) => (
          <ShopCard key={s.id} shop={s}>
            <p>{t("shops.owner")}: {s.business}</p>
            <ul className="pills">
              <li className={s.status === "active" ? undefined : "warn"}>{t(`status.${s.status}` as TextKey)}</li>
              {!s.listed && <li className="warn">{t("shops.link")}</li>}
            </ul>
          </ShopCard>
        ))}
      </ul>
    </>
  );
}
