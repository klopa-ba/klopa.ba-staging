import { dayPlus, localTime } from "@/core/hours";
import { translator, type Lang } from "./texts";

/* Days and times of reservations. Written without Intl names, so the server and every browser show the same. */

/** "Danas · 21.12., ponedjeljak" */
export function dayLabel(lang: Lang, day: string, today: string): string {
  const t = translator(lang), weekday = t(`day.${new Date(`${day}T00:00Z`).getUTCDay() as 0}`), date = `${Number(day.slice(8))}.${Number(day.slice(5, 7))}.`;
  const near = day === today ? `${t("venue.today")} · ` : day === dayPlus(today, 1) ? `${t("book.tomorrow")} · ` : "";
  return `${near}${date}, ${lang === "en" ? weekday : weekday.toLowerCase()}`;
}
export const timeLabel = (at: number) => localTime(new Date(at)).time;
export const whenLabel = (lang: Lang, at: number, today: string) => `${dayLabel(lang, localTime(new Date(at)).day, today)} · ${timeLabel(at)}`;
