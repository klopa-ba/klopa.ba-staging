import { localTime } from "@/core/hours";
import { nextStep, orderNo } from "@/core/orders";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";

/* Short texts about an order. Not in OrderParts.tsx: pages that are made on the server cannot call functions of a "use client" file. */

/** "K-1005", and for a call the table and what the guest wants. */
export const orderTitle = (lang: Lang, o: { kind: string; number: number | null; table: string }) => (o.kind === "order" ? orderNo(o.number) : `${fill(translator(lang)("table.n"), { n: o.table })} · ${translator(lang)(`kind.${o.kind}` as TextKey)}`);
export const orderGuest = (lang: Lang, o: { name: string }) => o.name || translator(lang)("order.guest");
/** The next step of an order with the text and the look of its button. Null: there is none. */
export function stepOf(o: { kind: string; status: string; channel: string; failed: string }, workflow: string): { text: TextKey; look: string } | null {
  const step = o.kind === "order" ? nextStep(o, workflow) : "completed", simple = workflow === "simple";
  const text: TextKey = o.kind !== "order" ? "board.done" : o.channel !== "tables" && simple ? "board.finish" : o.status === "delivering" ? "board.delivered" : o.channel === "delivery" && o.status === "ready" ? "board.out" : o.channel === "pickup" && o.status === "ready" ? "board.picked" : simple || o.status === "ready" ? "board.served" : o.status === "accepted" ? "board.start" : "board.ready";
  return step && !o.failed ? { text, look: step === "completed" ? "green" : step === "delivering" ? "ink" : "" } : null;
}
/** "22.12.2026." */
export const dateText = (at: number) => `${localTime(new Date(at)).day.split("-").reverse().map(Number).join(".")}.`;
/** "21.12.2026. 18:45", the same on the server and in every browser. */
export const orderDate = (at: number) => `${dateText(at)} ${timeLabel(at)}`;
