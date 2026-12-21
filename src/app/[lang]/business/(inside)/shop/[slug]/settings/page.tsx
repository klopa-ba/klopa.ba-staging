import { localTime, WEEK } from "@/core/hours";
import { addClosedDayAction, removeClosedDayAction, saveDetailsAction, saveHoursAction } from "@/server/actions";
import { getCover, getHours } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { DetailFields, Field } from "@/ui/Field";
import { PhotoForm } from "@/ui/PhotoForm";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

export default async function SettingsPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props, true), { hours, closedDays } = await getHours(me.id, shop.id), cover = await getCover(me.id, shop.id);
  const branch = <input type="hidden" name="branch" value={shop.id} />;
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages active="/settings" />
      <h1>{t("shop.settings")}</h1>
      <section className="box">
        <ActionForm lang={lang} action={saveDetailsAction} button="shop.save" keep>{branch}<DetailFields lang={lang} shop={shop} /></ActionForm>
      </section>
      <section className="box"><h2>{t("photo.cover")}</h2><PhotoForm lang={lang} branch={shop.id} photo={cover} /></section>
      <section className="box">
        <h2>{t("hours.title")}</h2>
        <p className="muted">{t("hours.hint")}</p>
        <ActionForm lang={lang} action={saveHoursAction} button="shop.save" keep>
          {branch}
          <div>
            {WEEK.map((d) => {
              const h = hours.find((x) => x.weekday === d);
              return (
                <div key={d} className="hours-row">
                  <label className="check"><input type="checkbox" name={`on${d}`} defaultChecked={Boolean(h)} />{t(`day.${d}`)}</label>
                  <Field label={t("hours.opens")} type="time" name={`opens${d}`} defaultValue={h?.opens} required={false} />
                  <Field label={t("hours.closes")} type="time" name={`closes${d}`} defaultValue={h?.closes} required={false} />
                </div>
              );
            })}
          </div>
        </ActionForm>
      </section>
      <section className="box">
        <h2>{t("hours.closedDays")}</h2>
        <ul className="rows">
          {closedDays.map((c) => (
            <li key={c.day}>
              <div>{c.day.split("-").reverse().join(".")}.{c.label && ` ${c.label}`}</div>
              <ActionForm lang={lang} action={removeClosedDayAction} button="hours.remove" quiet silent>{branch}<input type="hidden" name="day" value={c.day} /></ActionForm>
            </li>
          ))}
        </ul>
        <ActionForm lang={lang} action={addClosedDayAction} button="hours.add">
          {branch}
          <Field label={t("hours.day")} type="date" name="day" min={localTime(new Date()).day} />
          <Field label={t("hours.label")} name="label" maxLength={60} required={false} />
        </ActionForm>
      </section>
    </>
  );
}
