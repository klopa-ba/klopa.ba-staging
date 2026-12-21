import Link from "next/link";
import { notFound } from "next/navigation";
import { WEEK } from "@/core/hours";
import type { Lang } from "@/i18n/texts";
import { deleteDishAction, saveDailyAction } from "@/server/actions";
import { getDaily, getMenu } from "@/server/menu";
import { openShop } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { DishFields } from "@/ui/DishFields";
import { PhotoForm } from "@/ui/PhotoForm";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang; slug: string; dish: string }>; searchParams: Promise<{ from?: string }> };

/** Form for one dish of the daily offer. A new one can start as a copy of a dish from the menu. */
export default async function DailyDishPage(props: Props) {
  const { me, lang, t, shop } = await openShop(props, true), { dish: id } = await props.params, { from } = await props.searchParams;
  const dish = (await getDaily(me.id, shop.id)).find((d) => d.id === id);
  if (!dish && id !== "new") notFound();
  const menu = dish ? [] : await getMenu(me.id, shop.id), copy = menu.flatMap((c) => c.dishes).find((d) => d.id === from), start = dish ?? copy;
  const say = (x: { name_bs: string; name_en: string }) => (lang === "en" ? x.name_en || x.name_bs : x.name_bs);
  const hidden = <><input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="slug" value={shop.slug} />{dish && <input type="hidden" name="id" value={dish.id} />}</>;
  return (
    <>
      <p><Link href={`/shop/${shop.slug}/daily`} className="link">{t("app.back")}</Link></p>
      <h1>{t(dish ? "daily.edit" : "daily.add")}</h1>
      {dish ? <section className="box"><h2>{t("photo.title")}</h2><PhotoForm lang={lang} branch={shop.id} dish={dish.id} photo={dish.photo} /></section>
        : <p className="muted">{t("photo.later")}</p>}
      {menu.length > 0 && (
        <form className="box">
          <label className="field">
            <span>{t("daily.from")}</span>
            <select name="from" defaultValue={copy?.id}>
              {menu.map((c) => <optgroup key={c.id} label={say(c)}>{c.dishes.map((d) => <option key={d.id} value={d.id}>{say(d)}</option>)}</optgroup>)}
            </select>
          </label>
          <button className="button quiet">{t("daily.copy")}</button>
        </form>
      )}
      <div className="box">
        <ActionForm key={start?.id} lang={lang} action={saveDailyAction} button="menu.saveDish">
          {hidden}
          <Checks label={t("daily.days")} name="weekdays" chosen={dish?.weekdays?.map(String)} options={WEEK.map((d) => ({ id: String(d), text: t(`day.${d}`) }))} />
          <DishFields lang={lang} dish={start} />
        </ActionForm>
        {dish && <ActionForm lang={lang} action={deleteDishAction} button="menu.deleteDish" ask={t("menu.deleteAsk")} quiet>{hidden}<input type="hidden" name="back" value="daily" /></ActionForm>}
      </div>
    </>
  );
}
