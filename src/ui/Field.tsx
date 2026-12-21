import { useId, type ComponentProps } from "react";
import { translator, type Lang } from "@/i18n/texts";

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  const id = useId();
  return (
    <label className="field">
      <span>{label}</span>
      <input required aria-describedby={hint && id} {...input} />
      {hint && <small id={id}>{hint}</small>}
    </label>
  );
}

export const TextField = ({ label, ...input }: { label: string } & ComponentProps<"textarea">) => (
  <label className="field"><span>{label}</span><textarea rows={3} {...input} /></label>
);

type Details = { name: string; address: string; phone: string; description_bs: string; description_en: string };

/** What Admin fills in for a new shop, and the shop changes later. */
export function DetailFields({ lang, shop }: { lang: Lang; shop?: Details }) {
  const t = translator(lang);
  return (
    <>
      <Field label={t("shop.name")} name="name" defaultValue={shop?.name} minLength={2} maxLength={60} />
      <Field label={t("shop.address")} name="address" defaultValue={shop?.address} minLength={4} maxLength={100} />
      <Field label={t("shop.phone")} name="phone" type="tel" defaultValue={shop?.phone} maxLength={20} />
      <TextField label={t("shop.description_bs")} name="description_bs" defaultValue={shop?.description_bs} maxLength={300} />
      <TextField label={t("shop.description_en")} name="description_en" defaultValue={shop?.description_en} maxLength={300} />
    </>
  );
}
