"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { translator, type Lang } from "@/i18n/texts";
import { closeCashDayAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { Icon } from "./Icon";

export const PrintButton = ({ lang }: { lang: Lang }) => <button type="button" className="btn light" onClick={() => window.print()}><Icon name="receipt" />{translator(lang)("cash.print")}</button>;

/** The money that was counted at the end of the day. */
export function CashForm({ lang, branch, day, children }: { lang: Lang; branch: string; day: string; children: ReactNode }) {
  const t = translator(lang), router = useRouter();
  return (
    <section className="panel stack">
      {children}
      <ActionForm key={day} lang={lang} action={closeCashDayAction} button="cash.close" onDone={() => router.refresh()}>
        <input type="hidden" name="branch" value={branch} /><input type="hidden" name="day" value={day} />
        <Field label={t("cash.countedInput")} name="counted" inputMode="decimal" maxLength={9} autoComplete="off" />
        <Field label={t("cash.note")} name="cashNote" maxLength={200} required={false} />
      </ActionForm>
    </section>
  );
}
