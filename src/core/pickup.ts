import { dayPlus, localTime, MIN, moment, toMinutes, type Hours } from "./hours";
import { isOpen } from "./orders";

/* Rules of orders that are picked up or delivered. The browser and the server use the same ones. */

const DAYS = 3, STEP = 30;
/** Minutes that a shop has beside the preparation and the drive. */
export const SPARE = 20;
/** Times for "later": every half hour today and on the next two days, from half an hour after opening until closing. */
export function pickupTimes(hours: Hours[], closedDays: string[], prep: number, now: number): number[] {
  const today = localTime(new Date(now)).day, first = now + (prep + SPARE) * MIN;
  return Array.from({ length: DAYS }, (_, n) => dayPlus(today, n)).flatMap((day) => {
    const h = closedDays.includes(day) ? undefined : hours.find((x) => x.weekday === new Date(`${day}T00:00Z`).getUTCDay());
    if (!h) return [];
    const from = toMinutes(h.opens) + STEP, until = toMinutes(h.closes) > toMinutes(h.opens) ? toMinutes(h.closes) : 24 * 60;
    return Array.from({ length: Math.max(0, Math.ceil((until - from) / STEP)) }, (_, n) => moment(day, from + n * STEP)).filter((at) => at > first);
  });
}
export const NOTES = [2000, 5000, 10000, 20000]; // banknotes, in feninga

type Followed = { status: string; channel: string; workflow: string };
/** The steps that a customer sees. */
export const stepsOf = (o: Followed) => (o.workflow === "simple" ? ["new", "preparing", "completed"] : ["new", "accepted", "preparing", o.channel === "delivery" ? "delivering" : "ready", "completed"]);
/** With short steps everything between "accepted" and "finished" is one step. */
export const stepIndex = (o: Followed) => (o.workflow === "simple" && isOpen(o.status) && o.status !== "new" ? 1 : stepsOf(o).indexOf(o.channel === "delivery" && o.status === "ready" ? "preparing" : o.status)); // food that waits for the driver is still "in preparation" for the customer
export function trackKey(o: Followed): string {
  if (o.channel === "tables" && (o.status === "ready" || o.status === "completed")) return `${o.status}Table`;
  if (o.channel === "delivery" && o.status === "ready") return "readyDelivery";
  return o.workflow === "simple" && isOpen(o.status) && o.status !== "new" ? "inprogress" : o.status;
}
type Timed = { scheduledAt: number | null; dueAt: number | null; createdAt: number; prep: number | null; zoneMinutes?: number };
/** When the food should be ready, or at the door. Never in the past: then it is "in two minutes". */
export const readyAt = (o: Timed, prep: number, now: number) => o.scheduledAt ?? Math.max((o.dueAt ?? o.createdAt + (o.prep ?? prep) * MIN) + (o.zoneMinutes ?? 0) * MIN, now + 2 * MIN);

export const ISSUES = ["noAnswer", "wrongAddress", "refused", "payment", "other"] as const;
export const UNPAID_WHY = ["mistake", "notPaid", "other"] as const;
type Paid = { channel: string; status: string; paidAt: number | null };
/** The customer has the food, but nobody confirmed the money yet. A table pays at the cash register, so Klopa does not ask. */
export const cashDue = (o: Paid) => o.channel !== "tables" && o.status === "completed" && !o.paidAt;
/** Nobody came for it, or nobody opened the door. With short steps there is no "ready", so every accepted order counts. */
export const canMiss = (o: { channel: string; status: string }, workflow: string) => o.channel !== "tables" && ((o.status === "ready" && o.channel === "pickup") || o.status === "delivering" || (workflow === "simple" && ["accepted", "preparing"].includes(o.status)));
/** Days on the cash page. */
export const CASH_DAYS = 14;
