import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { listMyShops } from "@/server/my-shops";
import { ShopCard } from "@/ui/ShopCard";

export const instant = false; // private page: read fresh for each person

/** All shops of this person in one place. An owner sees every own shop, a waiter only the shop where they work. */
export default async function BusinessPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireMember(), t = translator((await params).lang), shops = await listMyShops(me.id);
  return (
    <>
      <h1>{t("shops.mine")}</h1>
      <p className="muted">{me.name}</p>
      <ul className="cards">
        {shops.map((s) => {
          const role = me.roles.find((r) => r.branch_id === s.id || (!r.branch_id && r.business_id === s.business_id))?.role;
          return (
            <ShopCard key={s.id} shop={s} href={`/shop/${s.slug}`}>
              <ul className="pills">
                {role && <li>{t(`role.${role}`)}</li>}
                {s.status !== "active" && <li className="warn">{t(`status.${s.status}` as TextKey)}</li>}
                {!s.listed && <li className="warn">{t("shops.link")}</li>}
              </ul>
            </ShopCard>
          );
        })}
      </ul>
    </>
  );
}
