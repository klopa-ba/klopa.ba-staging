import type { ReactNode } from "react";
import { ALLERGENS, formatAmount, LABELS } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import type { Dish } from "@/server/menu";
import { Checks } from "./Checks";
import { Field, TextField } from "./Field";

/** Fields of a dish. `afterPrice` is shown below the price. */
export function DishFields({ lang, dish, afterPrice }: { lang: Lang; dish?: Omit<Dish, "id">; afterPrice?: ReactNode }) {
  const t = translator(lang);
  return (
    <>
      <Field label={t("menu.nameBs")} name="name" defaultValue={dish?.name_bs} minLength={2} maxLength={80} />
      <Field label={t("menu.nameEn")} name="name_en" defaultValue={dish?.name_en} maxLength={80} required={false} />
      <Field label={t("menu.price")} hint={t("menu.priceHint")} name="price" inputMode="decimal" defaultValue={dish && formatAmount(dish.price)} maxLength={6} />
      {afterPrice}
      <TextField label={t("shop.description_bs")} name="description_bs" defaultValue={dish?.description_bs} maxLength={400} />
      <TextField label={t("shop.description_en")} name="description_en" defaultValue={dish?.description_en} maxLength={400} />
      <Field label={t("menu.highlight")} hint={t("menu.highlightHint")} name="highlight" defaultValue={dish?.highlight_bs} maxLength={30} required={false} />
      <Field label={t("menu.highlightEn")} name="highlight_en" defaultValue={dish?.highlight_en} maxLength={30} required={false} />
      <Checks label={t("menu.allergens")} name="allergens" chosen={dish?.allergens} options={ALLERGENS.map((a) => ({ id: a, text: t(`allergen.${a}`) }))} />
      <Checks label={t("menu.labels")} name="labels" chosen={dish?.labels} options={LABELS.map((l) => ({ id: l, text: t(`label.${l}`) }))} />
    </>
  );
}
