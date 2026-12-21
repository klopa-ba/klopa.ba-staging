"use client";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useRouter } from "next/navigation";
import type { Floor, PlanRequest } from "@/core/floor";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import type { OpenedPlan, PlanAnswer } from "@/server/floor";
import { toast } from "./toast";

/* The floor plan of the prototype (src/ui/prototype/floor.js, copied by `npm run look`) draws itself into an empty box.
   It asks for everything with messages, and this file answers in place of the prototype. The server checks each change again. */

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- the plan is plain JavaScript */
type Message = Record<string, any> & { floorEngine: string };
type Tell = (type: string, values?: Record<string, unknown>) => void;

function useFloor(lang: Lang, answer: (message: Message, tell: Tell) => void, settings = "") {
  const box = useRef<HTMLDivElement>(null), latest = useRef(answer), plan = useRef<{ root: Element; receive: (m: Message) => void; mount: (root: Element) => void } | null>(null);
  useEffect(() => { latest.current = answer; });
  /** Later and with a copy, so the plan never changes our data. */
  const tell = useCallback<Tell>((type, values = {}) => {
    const root = box.current, message = structuredClone({ floorEngine: type, ...values });
    queueMicrotask(() => { if (root?.isConnected && plan.current?.root === root) plan.current.receive(message); });
  }, []);
  const again = useCallback(() => { if (box.current) plan.current?.mount(box.current); }, []);
  useEffect(() => {
    const root = box.current!;
    let here = true;
    import("./prototype/floor").then(({ FE, connect }) => {
      if (!here) return;
      plan.current = FE;
      connect({ lang, settings, host: (from: Element, message: Message) => { if (here && from === root) latest.current(message, tell); } });
      FE.mount(root);
    });
    return () => { here = false; };
  }, [lang, settings, tell]);
  return { box, tell, again };
}

type PickProps = { lang: Lang; floors: Floor[]; free: string[]; chosen: string[]; onPick: (id: string) => void };

/** A guest taps a free table. Give it a new `key` when the free tables change. */
export function FloorPick({ lang, floors, free, chosen, onPick }: PickProps) {
  const t = translator(lang), { box, tell } = useFloor(lang, (message, say) => {
    if (message.floorEngine === "ready") say("init", { plan: { settings: {}, floors, reservations: [] }, day: null, available: free, selected: chosen });
    if (message.floorEngine === "select") onPick(message.id);
  });
  useEffect(() => tell("selection", { selected: chosen }), [chosen, tell]);
  return <div ref={box} className="fe-root klopa-floor-frame floor-pick" role="region" aria-label={t("floor.title")} data-embed="pick" data-floor-mode="pick" data-venue="guest" />;
}

export type View = "live" | "timeline" | "edit";
export type WorkHandle = { show: (view: View) => void; add: () => void };
type WorkProps = { lang: Lang; branch: string; name: string; view: View; settings: string; manages: boolean; onView: (view: View) => void; handleRef: RefObject<WorkHandle | null>;
  /** The day that was open before, so it stays when the person looks at the list. */
  dayRef: RefObject<string | null> };

type Reply = PlanAnswer & { open?: OpenedPlan; error?: TextKey };
const EVERY = 30_000;

/** Live view, calendar and editor of the tables. */
export function FloorWork({ lang, branch, name, view, settings, manages, onView, handleRef, dayRef }: WorkProps) {
  const t = translator(lang), router = useRouter(), revision = useRef(0), mode = useRef(view);
  const ask = useCallback(async (request: PlanRequest): Promise<Reply> => {
    try {
      const response = await fetch(`/api/v1/floor/${branch}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) });
      return response.headers.get("content-type")?.includes("json") ? await response.json() : { error: "app.error" };
    } catch {
      return { error: "app.error" }; // no internet
    }
  }, [branch]);
  const say = (key?: TextKey) => (key ? t(key) : "");

  async function onMessage(m: Message, tell: Tell) {
    const date = dayRef.current ?? "";
    const redraw = async () => { const now = await ask({ type: "day", date }); if (now.day) tell("refresh", { day: now.day }); };
    switch (m.floorEngine) {
      case "ready": {
        const { open, error } = await ask({ type: "open", ...(date ? { date } : {}) });
        if (!open) return toast(say(error), true);
        revision.current = open.revision;
        dayRef.current = open.day.date;
        return tell("init", { plan: { settings: { venueName: name, ...open.settings, ...open.day.settings }, floors: open.floors, reservations: open.day.reservations }, day: open.day, view: mode.current });
      }
      case "view":
        mode.current = m.view;
        return onView(m.view);
      case "day": {
        dayRef.current = m.date;
        const now = await ask({ type: "day", date: m.date });
        return now.day ? tell("refresh", { day: now.day }) : toast(say(now.error), true);
      }
      case "booking-hours": {
        const { range } = await ask({ type: "hours", date: m.date });
        return tell("reply", { request: m.request, range: range ?? { from: 0, to: 0 } });
      }
      case "booking": {
        const action = { saveReservation: { type: "save", reservation: m.reservation, expected: m.expected ?? null }, cancelReservation: { type: "cancel", id: m.id }, walkin: { type: "walkin", table: m.id, guests: m.guests } }[m.action as string]
          ?? { type: m.action, id: m.id, expected: m.expected, tableIds: m.tableIds, start: m.start, duration: m.duration };
        const now = await ask({ ...action, date } as PlanRequest);
        if (m.request != null) tell("reply", { request: m.request, error: say(now.error) });
        else toast(say(now.error ?? "done.saved"), Boolean(now.error));
        if (!now.day) return redraw();
        const moved = now.day.date !== date;
        dayRef.current = now.day.date;
        tell("refresh", { day: now.day, changeDate: moved });
        return router.refresh(); // the number in the menu and the list
      }
      case "import": {
        const now = await ask({ type: "import", floors: m.floors });
        return tell("layout-import", now.floors ? { floors: now.floors } : { error: say(now.error) });
      }
      case "save": {
        const now = await ask({ type: "layout", floors: m.floors, revision: revision.current });
        if (now.revision) revision.current = now.revision;
        tell("layout-result", { request: m.request, error: say(now.error), notice: now.error ? "" : t("done.saved") });
        return now.error ? undefined : redraw();
      }
      case "settings": {
        const now = await ask({ type: "settings", hold: m.hold, soon: m.soon, grid: m.grid });
        tell("reply", { request: m.request, error: say(now.error) });
        if (now.error) return;
        tell("settings-result", { settings: { defaultDuration: Number(m.hold), soonMinutes: Number(m.soon), gridSize: Number(m.grid) } });
        toast(t("done.saved"));
        return redraw();
      }
    }
  }
  const { box, tell, again } = useFloor(lang, onMessage, settings);

  useEffect(() => {
    handleRef.current = { show: (next) => tell("mode", { view: next }), add: () => tell("new-dialog") };
    return () => { handleRef.current = null; };
  }, [handleRef, tell]);

  // Another tablet may have changed something, so ask again from time to time while this page is visible.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden || !dayRef.current) return;
      const date = dayRef.current, now = await ask({ type: "day", date });
      if (!now.day || dayRef.current !== date) return;
      if (now.revision !== undefined && now.revision !== revision.current && mode.current !== "edit") return again();
      tell("refresh", { day: now.day });
    }, EVERY);
    return () => clearInterval(timer);
  }, [ask, tell, again, dayRef]);

  return <div ref={box} className={`fe-root klopa-floor-frame floor-workspace ${manages ? "" : "only-view"}`} role="region" aria-label={t("service.reservations")} data-embed="workspace" data-floor-mode="workspace" data-venue={branch} />;
}
