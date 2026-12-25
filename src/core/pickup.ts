import { dayPlus, localTime, MIN, moment, toMinutes, type Hours } from "./hours";
import { isOpen, LOST } from "./orders";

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

type Ended = { status: string; channel?: string; reason?: string | null; issueType?: string | null };
/** The outcome in more detail than the status: an order may be not delivered or not paid. The texts "col.…" and "track.now.…" know these words. */
export function outcomeOf(o: Ended): string {
  if (o.status === "noshow" && o.issueType === "payment") return "unpaid";
  return (o.status === "noshow" && o.channel === "delivery") || (o.status === "unfulfilled" && o.reason === "delivery") ? "undelivered" : o.status;
}

type Followed = Ended & { channel: string; workflow: string };
/** The steps that a customer sees. */
export const stepsOf = (o: Followed) => (o.workflow === "simple" ? ["new", "preparing", "completed"] : ["new", "accepted", "preparing", o.channel === "delivery" ? "delivering" : "ready", "completed"]);
/** With short steps everything between "accepted" and "finished" is one step. */
export const stepIndex = (o: Followed) => (o.workflow === "simple" && isOpen(o.status) && o.status !== "new" ? 1 : stepsOf(o).indexOf(o.channel === "delivery" && o.status === "ready" ? "preparing" : o.status)); // food that waits for the driver is still "in preparation" for the customer
export function trackKey(o: Followed): string {
  if (o.channel === "tables" && (o.status === "ready" || o.status === "completed")) return `${o.status}Table`;
  if (o.channel === "delivery" && o.status === "ready") return "readyDelivery";
  if ((LOST as readonly string[]).includes(o.status)) return outcomeOf(o);
  return o.workflow === "simple" && isOpen(o.status) && o.status !== "new" ? "inprogress" : o.status;
}
type Timed = { scheduledAt: number | null; dueAt: number | null; createdAt: number; prep: number | null; zoneMinutes?: number };
/** When the food should be ready, or at the door. Never in the past: then it is "in two minutes". */
export const readyAt = (o: Timed, prep: number, now: number) => o.scheduledAt ?? Math.max((o.dueAt ?? o.createdAt + (o.prep ?? prep) * MIN) + (o.zoneMinutes ?? 0) * MIN, now + 2 * MIN);

/** What may go wrong with the customer. */
export const ISSUES = ["noAnswer", "absent", "wrongAddress", "refused", "payment", "other"] as const;
/** Nobody waits at a door for an order that is picked up. */
export const issuesFor = (channel: string) => ISSUES.filter((i) => (channel === "delivery" ? i !== "absent" : i !== "noAnswer" && i !== "wrongAddress"));
export const UNPAID_WHY = ["mistake", "notPaid", "other"] as const;
type Paid = { channel: string; status: string; paidAt: number | null };
/** The customer has the food, but nobody confirmed the money yet. A table pays at the cash register, so Klopa does not ask. */
export const cashDue = (o: Paid) => o.channel !== "tables" && o.status === "completed" && !o.paidAt;
/** Nobody came for it, or nobody opened the door. With short steps there is no "ready", so every accepted order counts. */
export const canMiss = (o: { channel: string; status: string }, workflow: string) => o.channel !== "tables" && ((o.status === "ready" && o.channel === "pickup") || o.status === "delivering" || (workflow === "simple" && ["accepted", "preparing"].includes(o.status)));
/** An accepted order that will not be completed. */
export const canFail = (o: { kind: string; status: string }) => o.kind === "order" && isOpen(o.status) && o.status !== "new";
/** Reasons of the shop: the order was not fulfilled, and the customer is not to blame. */
export const SHOP_FAULTS = ["missing", "delivery", "other"] as const;
export const FAULTS = [...SHOP_FAULTS, "noAnswer", "absent", "wrongAddress", "refused", "payment"] as const;
export type Fault = (typeof FAULTS)[number];
export const isShopFault = (f: Fault): f is (typeof SHOP_FAULTS)[number] => (SHOP_FAULTS as readonly string[]).includes(f);
/** The reasons that make sense for this order now. The customer can be the reason only when the food was ready for them. */
export const faultsFor = (o: { channel: string; status: string }, workflow: string): Fault[] =>
  [...SHOP_FAULTS.filter((f) => f !== "delivery" || o.channel === "delivery"), ...(canMiss(o, workflow) ? issuesFor(o.channel).filter((i) => i !== "other") : [])];
/** Days on the cash page. */
export const CASH_DAYS = 14;
