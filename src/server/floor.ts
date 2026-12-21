import "server-only";
import { sql } from "kysely";
import { GRIDS, holds, HOLDS, SOONS } from "@/core/bookings";
import { floorDay, importPlan, samePlanBooking, type Floor, type FloorDay, type FloorTable, type PlanRequest } from "@/core/floor";
import { toMinutes } from "@/core/hours";
import { CLOSED } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import { asMember, asSystem } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { cancelOnPlan, changeVisit, find, hostWork, loadShop, moveToTable, readRules, saveOnPlan, walkIn, type Loaded, type Tx } from "./bookings";
import { logForShop } from "./menu";
import { oneOrderAtATime } from "./orders";

type Drawn = Pick<Floor, "id" | "name" | "sections" | "objects">;

/** The plan as the editor knows it. A shop without a plan starts with one empty floor. */
export async function readPlan(tx: Tx, branch: string, empty: string): Promise<{ floors: Floor[]; revision: number }> {
  const plan = await tx.selectFrom("floor_plans").select(["floors", "revision"]).where("branch_id", "=", branch).executeTakeFirst();
  const tables = await tx.selectFrom("shop_tables").select(["id", "floor_id", "name", "shape", "x", "y", "w", "h", "rot", "seats", "reservable"]).where("branch_id", "=", branch).where("removed", "=", false).orderBy("position").execute();
  const floors = ((plan?.floors as Drawn[] | undefined) ?? [{ id: "ground", name: empty, sections: [], objects: [] }]).map((f) => ({
    ...f, tables: tables.filter((t) => t.floor_id === f.id).map((t): FloorTable => ({ id: t.id, num: t.name, shape: t.shape as FloorTable["shape"], x: t.x, y: t.y, w: t.w, h: t.h, rot: t.rot, seats: t.seats, reservable: t.reservable })),
  }));
  return { floors, revision: plan?.revision ?? 0 };
}

export async function savePlan(tx: Tx, l: Loaded, me: string, branch: string, floors: Floor[], revision: number, empty: string) {
  const now = await readPlan(tx, branch, empty);
  if (now.revision !== revision) throw new Refused("floor.changedElsewhere");
  const planned = new Map(floors.flatMap((f) => f.tables).map((t) => [t.id, t]));
  for (const b of l.bookings.filter((x) => holds(x, l.now) && x.tableIds.length)) {
    const seats = b.tableIds.reduce((n, id) => n + (planned.get(id)?.seats ?? 0), 0);
    if (b.tableIds.some((id) => !planned.get(id)?.reservable) || seats < b.guests) throw new Refused("floor.inUse");
  }
  await oneOrderAtATime(tx, branch); // no order may arrive for a table that is just going away
  const ordered = await tx.selectFrom("orders").select("table_id").where("branch_id", "=", branch).where("status", "not in", CLOSED).execute();
  if (ordered.some((o) => o.table_id && !planned.has(o.table_id))) throw new Refused("table.inUse");
  const drawn = JSON.stringify(floors.map(({ id, name, sections, objects }) => ({ id, name, sections, objects }))), next = revision + 1;
  await tx.insertInto("floor_plans").values({ branch_id: branch, floors: drawn, revision: next }).onConflict((c) => c.column("branch_id").doUpdateSet({ floors: drawn, revision: next })).execute();
  // First all tables go away, then the planned ones come back. So two tables can also swap their numbers.
  await tx.updateTable("shop_tables").set({ removed: true }).where("branch_id", "=", branch).where("removed", "=", false).execute();
  const rows = floors.flatMap((f) => f.tables.map((t) => ({ branch_id: branch, id: t.id, floor_id: f.id, area: f.name, name: t.num, seats: t.seats, reservable: t.reservable, shape: t.shape, x: t.x, y: t.y, w: t.w, h: t.h, rot: t.rot, removed: false })));
  const NEW = ["floor_id", "area", "name", "seats", "reservable", "shape", "x", "y", "w", "h", "rot", "position", "removed"] as const;
  if (rows.length)
    await tx.insertInto("shop_tables").values(rows.map((t, position) => ({ ...t, position }))).onConflict((c) => c.columns(["branch_id", "id"]).doUpdateSet((e) => Object.fromEntries(NEW.map((k) => [k, e.ref(`excluded.${k}`)])))).execute();
  // The editor saves after every step. One line an hour is enough in the activity.
  const logged = await asSystem(tx, () => tx.selectFrom("audit_log").select("id").where("branch_id", "=", branch).where("user_id", "=", me).where("action", "=", "floor_changed").where("at", ">", sql<Date>`now() - interval '1 hour'`).executeTakeFirst());
  if (!logged) await logForShop(tx, me, branch, "floor_changed", "");
  return next;
}

const dayView = (l: Loaded, day: string): FloorDay => floorDay(day, l.bookings, l.shop.blocks, l.hoursOn(day), l.shop.rules, l.now);

/** What the floor plan needs when it opens. */
const openPlan = (me: string, branch: string, lang: Lang, day?: string) =>
  asMember(me, async (tx) => {
    const l = await loadShop(tx, branch, Date.now(), day);
    return { ...(await readPlan(tx, branch, translator(lang)("floor.default"))), day: dayView(l, day ?? l.today), settings: { soonMinutes: l.shop.rules.soon_minutes, gridSize: l.shop.rules.grid_size } };
  });
export type OpenedPlan = Awaited<ReturnType<typeof openPlan>>;

export type PlanAnswer = { open?: OpenedPlan; day?: FloorDay; range?: { from: number; to: number }; revision?: number; floors?: Floor[] };

/** Everything that the plan and the calendar ask for. Each change is checked again here. */
export async function answerPlan(me: string, branch: string, lang: Lang, r: PlanRequest): Promise<PlanAnswer> {
  const empty = translator(lang)("floor.default");
  if (r.type === "open") return { open: await openPlan(me, branch, lang, r.date) };
  if (r.type === "day")
    return asMember(me, async (tx) => {
      const plan = await tx.selectFrom("floor_plans").select("revision").where("branch_id", "=", branch).executeTakeFirst();
      return { day: dayView(await loadShop(tx, branch, Date.now(), r.date), r.date), revision: plan?.revision ?? 0 };
    });
  if (r.type === "hours")
    return asMember(me, async (tx) => {
      const h = (await loadShop(tx, branch, Date.now(), r.date)).hoursOn(r.date);
      return { range: h ? { from: toMinutes(h.opens), to: h.closes > h.opens ? toMinutes(h.closes) : 1440 } : { from: 0, to: 0 } };
    });
  if (r.type === "import") return asMember(me, async (tx) => ({ floors: importPlan((await readPlan(tx, branch, empty)).floors, r.floors, translator(lang)("floor.existing")) }));
  if (r.type === "settings") {
    const values = { hold_minutes: r.hold, soon_minutes: r.soon, grid_size: r.grid };
    if (!HOLDS.some((x) => x === r.hold) || !SOONS.some((x) => x === r.soon) || !GRIDS.some((x) => x === r.grid)) throw new Refused("error.numbers");
    return asMember(me, async (tx) => {
      await tx.insertInto("booking_rules").values({ ...(await readRules(tx, branch)), branch_id: branch, ...values }).onConflict((c) => c.column("branch_id").doUpdateSet(values)).execute();
      await logForShop(tx, me, branch, "booking_rules", "");
      return {};
    });
  }
  if (r.type === "layout")
    return hostWork(me, branch, async (tx, l) => {
      const { rows } = await sql<{ ok: boolean }>`select private.manages_branch(${branch}) as ok`.execute(tx);
      if (!rows[0]?.ok) throw new NotAllowed(); // a waiter may look at the plan, but not change it
      return { revision: await savePlan(tx, l, me, branch, r.floors, r.revision, empty) };
    });

  const day = r.type === "save" ? r.reservation.date : r.date;
  await hostWork(me, branch, async (tx, l, log) => {
    const shown = (id: string, date: string) => dayView(l, date).reservations.find((x) => x.id === id);
    switch (r.type) {
      case "save": {
        const e = r.expected, n = r.reservation;
        if (e && !samePlanBooking(shown(e.id, e.date), e)) throw new Refused("book.changed");
        return saveOnPlan(tx, l, log, branch, { day: n.date, start: n.start, duration: n.duration, guests: n.guests, name: n.name.trim(), phone: n.phone.trim(), note: n.note.trim().slice(0, 120), tableIds: n.tableIds, confirm: n.status === "booked" }, e ? find(l, e.id, ["pending", "confirmed"]) : undefined);
      }
      case "cancel": return cancelOnPlan(tx, l, log, r.id);
      case "walkin":
        if (r.date !== l.today) throw new Refused("book.conflict");
        return walkIn(tx, l, branch, r.table, r.guests, translator("bs")("floor.walkIn"));
      case "move":
        if (!samePlanBooking(shown(r.id, r.date), r.expected)) throw new Refused("book.changed");
        return moveToTable(tx, l, branch, find(l, r.id, ["pending", "confirmed", "seated"]), r.tableIds);
      case "reschedule": {
        if (!samePlanBooking(shown(r.id, r.date), r.expected)) throw new Refused("book.changed");
        const b = find(l, r.id, ["pending", "confirmed"]);
        return saveOnPlan(tx, l, log, branch, { day: r.date, start: r.start, duration: r.duration, guests: b.guests, name: b.name, phone: b.phone, note: b.note, tableIds: r.tableIds, confirm: false }, b);
      }
      default: return changeVisit(tx, l, log, r.id, r.type);
    }
  }, day);
  return asMember(me, async (tx) => ({ day: dayView(await loadShop(tx, branch, Date.now(), day), day) }));
}
