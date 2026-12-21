/** Opening hours in Sarajevo time. Times are "HH:MM", days are "YYYY-MM-DD", weekday 0 is Sunday. */
export type Hours = { weekday: number; opens: string; closes: string };

/** Monday first, as people here read a week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;

const format = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Sarajevo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** Day, weekday and time in Sarajevo, wherever the server is. */
export function localTime(at: Date) {
  const p = Object.fromEntries(format.formatToParts(at).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  return { day, weekday: new Date(`${day}T00:00Z`).getUTCDay(), time: `${p.hour}:${p.minute}` };
}

const dayBefore = (day: string) => new Date(Date.parse(`${day}T00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** When the shop closes if it is open now, otherwise null. A shop can stay open after midnight, also into a closed day. */
export function openUntil(hours: Hours[], closedDays: string[], at: Date): string | null {
  const now = localTime(at), of = (weekday: number) => hours.find((h) => h.weekday === weekday);
  const today = closedDays.includes(now.day) ? undefined : of(now.weekday);
  if (today && now.time >= today.opens && (now.time < today.closes || today.closes < today.opens)) return today.closes;
  const yesterday = closedDays.includes(dayBefore(now.day)) ? undefined : of((now.weekday + 6) % 7);
  if (yesterday && yesterday.closes < yesterday.opens && now.time < yesterday.closes) return yesterday.closes;
  return null;
}

export const MIN = 60_000;
/** Another day, some days later or earlier. */
export const dayPlus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** The moment when the clock in Sarajevo shows this many minutes after midnight. It also knows summer time. */
export function moment(day: string, minutes: number): number {
  const wanted = Date.parse(`${day}T00:00Z`) + minutes * MIN;
  let at = wanted;
  for (let i = 0; i < 2; i++) {
    const shown = localTime(new Date(at));
    at += wanted - Date.parse(`${shown.day}T${shown.time}Z`);
  }
  return at;
}

/** Minutes after midnight of this day. The day after counts on from 1440, the day before is 0. */
export function minuteOf(at: number, day: string): number {
  const { day: shown, time } = localTime(new Date(at));
  return shown < day ? 0 : toMinutes(time) + (shown > day ? 1440 : 0);
}
