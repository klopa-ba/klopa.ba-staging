import Link from "next/link";
import { notFound } from "next/navigation";
import { ALLERGENS, formatAmount, LABELS } from "@/core/menu";
import type { Lang } from "@/i18n/texts";
import { deleteDishAction, saveDishAction } from "@/server/actions";
import { getMenu } from "@/server/menu";
import { openShop } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { Field, TextField } from "@/ui/Field";
import { PhotoForm } from "@/ui/PhotoForm";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang; slug: string; dish: string }>; searchParams: Promise<{ category?: string }> };

/** Form for one dish. The address ends with "new" for a new one. */
export default async function DishPage(props: Props) {
  const { me, lang, t, shop } = await openShop(props, true), { dish: id } = await props.params, { category } = await props.searchParams;
  const menu = await getMenu(me.id, shop.id), dish = menu.flatMap((c) => c.dishes).find((d) => d.id === id);
  if (!menu.length || (!dish && id !== "new")) notFound();
  const hidden = <><input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="slug" value={shop.slug} />{dish && <input type="hidden" name="id" value={dish.id} />}</>;
  return (
    <>
      <p><Link href={`/shop/${shop.slug}/menu`} className="link">{t("app.back")}</Link></p>
      <h1>{t(dish ? "menu.editDish" : "menu.newDish")}</h1>
      {dish ? <section className="box"><h2>{t("photo.title")}</h2><PhotoForm lang={lang} branch={shop.id} dish={dish.id} photo={dish.photo} /></section>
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
          <Field label={t("menu.nameBs")} name="name" defaultValue={dish?.name_bs} minLength={2} maxLength={80} />
          <Field label={t("menu.nameEn")} name="name_en" defaultValue={dish?.name_en} maxLength={80} required={false} />
          <Field label={t("menu.price")} hint={t("menu.priceHint")} name="price" inputMode="decimal" defaultValue={dish && formatAmount(dish.price)} maxLength={6} />
          <TextField label={t("shop.description_bs")} name="description_bs" defaultValue={dish?.description_bs} maxLength={400} />
          <TextField label={t("shop.description_en")} name="description_en" defaultValue={dish?.description_en} maxLength={400} />
          <Checks label={t("menu.allergens")} name="allergens" chosen={dish?.allergens} options={ALLERGENS.map((a) => ({ id: a, text: t(`allergen.${a}`) }))} />
          <Checks label={t("menu.labels")} name="labels" chosen={dish?.labels} options={LABELS.map((l) => ({ id: l, text: t(`label.${l}`) }))} />
          <label className="check"><input type="checkbox" name="recommended" defaultChecked={dish?.recommended} />{t("menu.recommended")}</label>
        </ActionForm>
        {dish && <ActionForm lang={lang} action={deleteDishAction} button="menu.deleteDish" ask={t("menu.deleteAsk")} quiet>{hidden}</ActionForm>}
      </div>
    </>
  );
}
