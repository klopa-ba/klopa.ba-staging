"use client";
import { useState } from "react";
import { WEEK, type Hours } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { saveHoursAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";

/** Opening hours of the week. A day that is not ticked is closed. */
export function HoursForm({ lang, branch, hours }: { lang: Lang; branch: string; hours: Hours[] }) {
  const t = translator(lang), [open, setOpen] = useState(hours.map((h) => h.weekday));
  return (
    <ActionForm lang={lang} action={saveHoursAction} button="shop.save" keep>
      <input type="hidden" name="branch" value={branch} />
      <div className="hours-edit">
        {WEEK.map((d) => {
          const h = hours.find((x) => x.weekday === d), day = t(`day.${d}`), off = !open.includes(d);
          return (
            <div key={d}>
              <label className="check"><input type="checkbox" name={`on${d}`} checked={!off} onChange={(e) => setOpen(e.target.checked ? [...open, d] : open.filter((x) => x !== d))} />{day}</label>
              <input className="input" type="time" name={`opens${d}`} defaultValue={h?.opens ?? "08:00"} aria-label={`${day}, ${t("hours.opens")}`} disabled={off} />
              <input className="input" type="time" name={`closes${d}`} defaultValue={h?.closes ?? "22:00"} aria-label={`${day}, ${t("hours.closes")}`} disabled={off} />
            </div>
          );
        })}
      </div>
      <small>{t("hours.hint")}</small>
    </ActionForm>
  );
}
