import Link from "next/link";
import { notFound } from "next/navigation";
import { formatAmount, formatMoney } from "@/core/menu";
import type { Lang } from "@/i18n/texts";
import { deleteDishAction, saveDishAction } from "@/server/actions";
import { getEditedMenu, oldPriceLimit } from "@/server/menu";
import { openShop } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { DishFields } from "@/ui/DishFields";
import { Field } from "@/ui/Field";
import { PhotoForm } from "@/ui/PhotoForm";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang; slug: string; dish: string }>; searchParams: Promise<{ category?: string }> };

/** Form for one dish. The address ends with "new" for a new one. */
export default async function DishPage(props: Props) {
  const { me, lang, t, shop } = await openShop(props, true), { dish: id } = await props.params, { category } = await props.searchParams;
  const { draft, menu } = await getEditedMenu(me.id, shop.id), dish = menu.flatMap((c) => c.dishes).find((d) => d.id === id);
  if (!menu.length || (!dish && id !== "new")) notFound();
  // Photos are not part of a draft: they belong to the dish that guests see now.
  const shown = dish && (dish.original_id ?? dish.id), limit = shown ? await oldPriceLimit(me.id, shown) : null;
  const hidden = <><input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="slug" value={shop.slug} />{dish && <input type="hidden" name="id" value={dish.id} />}</>;
  return (
    <>
      <p><Link href={`/shop/${shop.slug}/menu`} className="link">{t("app.back")}</Link></p>
      <h1>{t(dish ? "menu.editDish" : "menu.newDish")}</h1>
      {draft && <p className="message">{t(dish?.original_id ? "draft.dishPhoto" : "draft.editing")}</p>}
      {dish ? <section className="box"><h2>{t("photo.title")}</h2><PhotoForm lang={lang} branch={shop.id} dish={shown} photo={dish.photo} /></section>
        : <p className="muted">{t("photo.later")}</p>}
      <div className="box">
        <ActionForm lang={lang} action={saveDishAction} button="menu.saveDish">
          {hidden}
          <label className="field">
            <span>{t("menu.category")}</span>
            <select name="category" defaultValue={dish?.category_id ?? category}>
              {menu.map((c) => <option key={c.id} value={c.id}>{lang === "en" ? c.name_en || c.name_bs : c.name_bs}</option>)}
            </select>
          </label>
          <DishFields lang={lang} dish={dish} afterPrice={
            limit ? <Field label={t("menu.oldPrice")} hint={`${t("menu.oldPriceHint")} ${formatMoney(limit)}.`} name="old_price" inputMode="decimal" defaultValue={dish?.old_price ? formatAmount(dish.old_price) : ""} maxLength={6} required={false} />
              : <input type="hidden" name="old_price" value="" />
          } />
          <label className="check"><input type="checkbox" name="recommended" defaultChecked={dish?.recommended} />{t("menu.recommended")}</label>
        </ActionForm>
        {dish && <ActionForm lang={lang} action={deleteDishAction} button="menu.deleteDish" ask={t(draft ? "draft.deleteAsk" : "menu.deleteAsk")} quiet>{hidden}<input type="hidden" name="back" value="menu" /></ActionForm>}
      </div>
    </>
  );
}
