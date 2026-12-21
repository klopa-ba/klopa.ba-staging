import { useId, type ComponentProps, type ReactNode } from "react";
import { translator, type Lang } from "@/i18n/texts";

type Common = { label: string; hint?: string };

export function Field({ label, hint, ...input }: Common & ComponentProps<"input">) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><input id={id} required aria-describedby={hint && `${id}h`} {...input} />{hint && <small id={`${id}h`}>{hint}</small>}</div>;
}

export function TextField({ label, hint, ...input }: Common & ComponentProps<"textarea">) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><textarea id={id} {...input} />{hint && <small>{hint}</small>}</div>;
}

export function Select({ label, hint, children, ...input }: Common & ComponentProps<"select"> & { children: ReactNode }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><select id={id} {...input}>{children}</select>{hint && <small>{hint}</small>}</div>;
}

type Details = { name: string; address: string; phone: string; description_bs: string; description_en: string };

/** What Admin fills in for a new shop, and the shop changes later. */
export function DetailFields({ lang, shop }: { lang: Lang; shop?: Details }) {
  const t = translator(lang);
  return (
    <>
      <div className="field-row">
        <Field label={t("shop.name")} name="name" defaultValue={shop?.name} minLength={2} maxLength={60} />
        <Field label={t("shop.phone")} name="phone" type="tel" defaultValue={shop?.phone} maxLength={20} />
      </div>
      <Field label={t("shop.address")} name="address" defaultValue={shop?.address} minLength={4} maxLength={100} />
      <TextField label={t("shop.description_bs")} name="description_bs" defaultValue={shop?.description_bs} maxLength={300} />
      <TextField label={t("shop.description_en")} name="description_en" defaultValue={shop?.description_en} maxLength={300} />
    </>
  );
}
