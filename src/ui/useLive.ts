import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MIN } from "@/core/hours";
import { orderNo } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import { localTime } from "@/core/hours";
import type { Pulse } from "@/server/orders";
import { play, wakeSound } from "./sounds";
import { toast } from "./toast";

const FAST = 8_000, SLOW = 30_000;
/** Pages that show orders. Only these are drawn again when something changed, so nobody loses what they are typing elsewhere. */
const DRAWS = ["", "orders", "recent", "waiter", "kitchen", "driver", "notifications"];

/** Asks the server for news, rings and draws the page again. Gives back how many orders and calls wait now; null = not known yet. */
export function useLive(lang: Lang, branch: string | undefined, page: string) {
  const router = useRouter(), [state, setState] = useState<{ branch: string; waiting: number; bookings: number; lost: boolean } | null>(null);
  const known = useRef<{ branch: string; version: string; drawn: string; ids: Set<string>; slots: Map<string, number> } | null>(null), draws = DRAWS.includes(page), fast = ["orders", "waiter", "kitchen", "driver"].includes(page);

  useEffect(() => {
    document.addEventListener("pointerdown", wakeSound, { once: true });
    return () => document.removeEventListener("pointerdown", wakeSound);
  }, []);
  useEffect(() => {
    if (!branch) return;
    const t = translator(lang), stop = new AbortController();
    let timer: ReturnType<typeof setTimeout>, failed = 0;
    async function look() {
      try {
        const answer = await fetch(`/api/v1/orders/${branch}`, { cache: "no-store", signal: stop.signal });
        if (!answer.ok) throw new Error(String(answer.status));
        tell((await answer.json()) as Pulse);
        failed = 0;
      } catch {
        if (stop.signal.aborted) return;
        failed++;
        if (failed === 3) { toast(t("board.offline"), true); setState((s) => s && { ...s, lost: true }); }
      }
      if (!stop.signal.aborted) timer = setTimeout(look, fast ? FAST : SLOW);
    }
    function tell(p: Pulse) {
      const old = known.current?.branch === branch ? known.current : null, ids = new Set([...p.orders, ...p.bookings].map((x) => x.id));
      const orders = old ? p.orders.filter((o) => !old.ids.has(o.id)) : [], bookings = old ? p.bookings.filter((b) => !old.ids.has(b.id)) : [];
      let wait = 0;
      const ring = (name: string, text: string) => { play(name, wait); wait += 1.3; toast(text, true); };
      const booked = bookings.at(-1), call = orders.filter((o) => o.kind !== "order").at(-1), order = orders.filter((o) => o.kind === "order" && o.channel === "tables").at(-1), online = orders.filter((o) => o.channel !== "tables").at(-1);
      if (booked) ring(p.sounds.online, fill(t("alert.booking"), { n: whenLabel(lang, booked.at, localTime(new Date()).day) }));
      if (call) ring(p.sounds.call, fill(t(`alert.${call.kind}`), { n: call.table }));
      if (order) ring(p.sounds.table, fill(t("alert.order"), { n: order.table }));
      if (online) ring(p.sounds.online, fill(t(online.channel === "delivery" ? "alert.delivery" : "alert.pickup"), { n: orderNo(online.number) }));
      // Nobody answered: it rings again after every pause that the shop chose.
      const slots = new Map(p.orders.map((o) => [o.id, Math.floor((p.now - o.at) / (p.remind * MIN))]));
      if (old && !wait && p.orders.some((o) => (slots.get(o.id) ?? 0) > (old.slots.get(o.id) ?? 0))) play(p.orders.every((o) => o.channel !== "tables") ? p.sounds.online : p.sounds.table);
      let drawn = old?.drawn ?? p.version;
      // An open window keeps its text; the page is drawn as soon as it is closed.
      if (draws && drawn !== p.version && !document.querySelector("#modal[open]")) { router.refresh(); drawn = p.version; }
      known.current = { branch: branch!, version: p.version, drawn, ids: new Set([...(old?.ids ?? []), ...ids]), slots };
      setState({ branch: branch!, waiting: p.orders.length, bookings: p.pending, lost: false });
    }
    void look();
    const back = () => { if (!document.hidden) { clearTimeout(timer); void look(); } };
    document.addEventListener("visibilitychange", back);
    return () => { stop.abort(); clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
  }, [branch, lang, router, draws, fast]);
  return state?.branch === branch ? state : null;
}
