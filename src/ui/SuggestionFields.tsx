"use client";
import { LONGEST, PRIORITIES, TYPES, type Priority, type SuggestionType } from "@/core/suggestions";
import { translator, type Lang } from "@/i18n/texts";
import { Select, TextField } from "./Field";

/** What should change, why, the type and the priority. The same in the window of the light bulb and in Admin. */
export function ContentFields({ lang, is }: { lang: Lang; is?: { text: string; why: string; type: SuggestionType; priority: Priority } }) {
  const t = translator(lang);
  return (
    <>
      <TextField label={t("sg.text")} name="sgText" defaultValue={is?.text} required minLength={3} maxLength={LONGEST.text} rows={6} placeholder={t("sg.textPh")} />
      <TextField label={t("sg.why")} name="sgWhy" defaultValue={is?.why} maxLength={LONGEST.why} rows={3} />
      <div className="field-row">
        <Select label={t("sg.type")} name="sgType" defaultValue={is?.type ?? "look"}>{TYPES.map((x) => <option key={x} value={x}>{t(`sg.type.${x}`)}</option>)}</Select>
        <Select label={t("sg.priority")} name="sgPriority" defaultValue={is?.priority ?? "medium"}>{PRIORITIES.map((x) => <option key={x} value={x}>{t(`sg.priority.${x}`)}</option>)}</Select>
      </div>
    </>
  );
}
