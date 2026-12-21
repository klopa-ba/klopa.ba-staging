import Link from "next/link";
import { localTime, WEEK } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { setAvailableAction } from "@/server/actions";
import { guestLink } from "@/server/manage-shops";
import { getDaily } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { QrCard } from "@/ui/QrCard";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

/** Dishes for chosen weekdays, day by day. */
export default async function DailyPage(props: ShopProps) {
  const { me, lang, t, shop, manages } = await openShop(props), daily = await getDaily(me.id, shop.id), here = `/shop/${shop.slug}/daily`, today = localTime(new Date()).weekday;
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages={manages} active="/daily" />
      <div className="row"><h1>{t("daily.title")}</h1>{manages && <Link className="button" href={`${here}/new`}>{t("daily.add")}</Link>}</div>
      <p className="muted">{t("daily.text")}</p>
      {WEEK.map((day) => {
        const dishes = daily.filter((d) => d.weekdays!.includes(day));
        return (
          <section key={day} className="box">
            <h2>{t(`day.${day}`)}{day === today && ` · ${t("daily.today")}`}</h2>
            {!dishes.length && <p className="muted">{t("daily.none")}</p>}
            <ul className="rows">
              {dishes.map((d) => {
                const name = lang === "en" ? d.name_en || d.name_bs : d.name_bs;
                return (
                  <li key={d.id}>
                    <div>{manages ? <Link className="link" href={`${here}/${d.id}`}>{name}</Link> : name}{!d.available && <> · <strong>{t("menu.sold")}</strong></>}</div>
                    <span className="price">{formatMoney(d.price)}</span>
                    {day === today && (
                      <ActionForm lang={lang} action={setAvailableAction} button={d.available ? "menu.setSold" : "menu.setAvailable"} quiet silent>
                        <input type="hidden" name="id" value={d.id} /><input type="hidden" name="available" value={String(!d.available)} />
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {daily.length > 0 && <><h2>{t("shop.qr")}</h2><p className="muted">{t("daily.link")}</p><QrCard lang={lang} name={`${shop.name}: ${t("daily.title")}`} link={`${await guestLink(shop.slug)}/daily`} /></>}
    </>
  );
}
