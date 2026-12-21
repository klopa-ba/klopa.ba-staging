import { z } from "zod";
import { endOf, occupied, shownStatus, STAFF_STEP, type Rules, type Times } from "./bookings";
import { minuteOf, moment, toMinutes } from "./hours";

/* The floor plan as the editor of the prototype knows it (js/core/floor-engine.js). The editor itself is copied by `npm run look`. */

const id = z.string().regex(/^[\w-]{1,80}$/), label = (max: number) => z.string().trim().min(1).max(max), place = z.number().min(-100_000).max(100_000), size = z.number().positive().max(100_000);
const box = { x: place, y: place, w: size, h: size, rot: place };
const table = z.object({ id, num: label(8).regex(/^[^<>&"]*$/), shape: z.enum(["square", "rect", "round"]), ...box, seats: z.number().int().min(1).max(30), reservable: z.boolean() });
const section = z.object({ id, name: label(80), color: z.string().regex(/^#[\da-f]{6}$/i), points: z.array(z.tuple([place, place])).min(3).max(500) });
const object = z.object({ id, type: z.enum(["wall", "door", "window", "bar", "plant", "text"]), ...box, label: z.string().max(120) });
const floor = z.object({ id, name: label(80), tables: z.array(table).max(300), sections: z.array(section).max(100), objects: z.array(object).max(300) });
const unique = (list: string[]) => new Set(list).size === list.length;
/** A plan that may be saved: every floor and table has its own key, and no two tables have the same number. */
export const floorPlan = z.array(floor).min(1).max(30).refine((f) => {
  const all = f.flatMap((x) => x.tables);
  return unique(f.map((x) => x.id)) && unique(all.map((t) => t.id)) && unique(all.map((t) => t.num)) && all.length <= 300;
});
export type Floor = z.output<typeof floor>;
export type FloorTable = Floor["tables"][number];

/** A plan from a file. Tables with a number that already exists keep their key, seats and reservations. Tables that are not in the file stay on their floor. */
export function importPlan(now: Floor[], file: Floor[], extraName: string): Floor[] {
  const old = new Map(now.flatMap((f) => f.tables).map((t) => [t.num, t])), ids = new Set([...old.values()].map((t) => t.id)), matched = new Set<string>();
  const floors: Floor[] = file.map((f) => ({ ...f, tables: f.tables.map((t) => {
    const same = old.get(t.num);
    if (same) { matched.add(same.id); return { ...t, id: same.id, seats: same.seats, reservable: same.reservable }; }
    let key = t.id;
    while (ids.has(key)) key = `${key.slice(0, 78)}-n`;
    ids.add(key);
    return { ...t, id: key };
  }) }));
  for (const f of now) {
    const tables = f.tables.filter((t) => !matched.has(t.id));
    if (!tables.length) continue;
    let { id, name } = f;
    while (floors.some((x) => x.id === id)) id += "-";
    while (floors.some((x) => x.name === name)) name += ` · ${extraName}`;
    floors.push({ ...f, id, name, tables });
  }
  return floors;
}

/** Free places under everything that is already on a floor. */
function places(f: Floor, n: number) {
  const step = 160, bottom = Math.max(0, ...f.tables.map((t) => t.y + t.h / 2), ...f.objects.map((o) => o.y + o.h / 2), ...f.sections.flatMap((s) => s.points.map((p) => p[1])));
  return Array.from({ length: n }, (_, i) => ({ x: 100 + (i % 8) * step, y: bottom + 100 + Math.floor(i / 8) * step }));
}
const newKey = () => crypto.randomUUID().slice(0, 13);
/** Tables that go on the floor with this name. A new name makes a new floor. */
function put(floors: Floor[], area: string, make: (f: Floor) => FloorTable[]): Floor[] {
  const here = floors.find((f) => f.name === area) ?? { id: `f-${newKey()}`, name: area, tables: [], sections: [], objects: [] };
  const next = { ...here, tables: [...here.tables, ...make(here)] };
  // The empty floor that every shop starts with goes away, when the first tables get another name.
  const kept = floors.filter((f) => f.tables.length || f.sections.length || f.objects.length || f.name === area);
  return kept.some((f) => f.id === here.id) ? kept.map((f) => (f.id === here.id ? next : f)) : [...kept, next];
}
const SIZE = 110;
export const addTables = (floors: Floor[], names: string[], seats: number, area: string) =>
  put(floors, area, (f) => { const at = places(f, names.length); return names.map((num, i) => ({ id: `t-${newKey()}`, num, seats, shape: seats > 6 ? "rect" : "square", ...at[i], w: SIZE, h: SIZE, rot: 0, reservable: true })); });
/** Changes one table. In another area it gets a free place there. */
export function moveTable(floors: Floor[], id: string, values: { num: string; seats: number }, area: string): Floor[] {
  const from = floors.find((f) => f.tables.some((t) => t.id === id))!, table = { ...from.tables.find((t) => t.id === id)!, ...values };
  if (from.name === area) return floors.map((f) => (f === from ? { ...f, tables: f.tables.map((t) => (t.id === id ? table : t)) } : f));
  return put(floors.map((f) => (f === from ? { ...f, tables: f.tables.filter((t) => t.id !== id) } : f)), area, (f) => [{ ...table, ...places(f, 1)[0] }]);
}

// ---------- One day on the plan ----------
export type DayBooking = Times & { id: string; name: string; phone: string; note: string; guests: number; tableIds: string[] };
const STATUS = { pending: "pending", confirmed: "booked", seated: "seated", done: "done", noshow: "noshow" } as const;
/** A reservation as the plan shows it. Times are minutes after midnight and may go past 1440. */
export const planBooking = z.object({
  id: z.string().max(80), tableIds: z.array(z.string().max(80)).max(20), name: z.string().max(80), phone: z.string().max(30), note: z.string().max(400), guests: z.number(),
  date: z.iso.date(), start: z.number(), duration: z.number(), status: z.string().max(20),
});
export type PlanBooking = z.output<typeof planBooking>;
type Hours = { opens: string; closes: string } | undefined;

export function floorDay(day: string, bookings: DayBooking[], blocked: { start: number; end: number }[], hours: Hours, rules: Rules, now: number) {
  const from = moment(day, 0), to = moment(day, 1440), minute = (at: number) => minuteOf(at, day);
  const reservations: PlanBooking[] = [];
  for (const b of bookings) {
    const shown = shownStatus(b, now), status = STATUS[shown as keyof typeof STATUS], time = occupied(b, now);
    if (!status || time.start >= to || time.end <= from) continue;
    reservations.push({ id: b.id, tableIds: b.tableIds, name: b.name, phone: b.phone, note: b.note, guests: b.guests, date: day, start: minute(time.start), duration: Math.max(1, minute(endOf(b)) - minute(time.start)), status });
  }
  const blocks = blocked.filter((b) => b.start < to && b.end > from).map((b) => ({ start: minute(b.start), end: Math.min(1440, minute(b.end)) }));
  const closes = hours && toMinutes(hours.closes) > toMinutes(hours.opens) ? toMinutes(hours.closes) : 1440;
  const first = Math.min(hours ? toMinutes(hours.opens) : 0, ...reservations.map((r) => r.start)), last = Math.max(closes, ...reservations.map((r) => r.start + r.duration));
  const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  return {
    date: day, reservations: reservations.sort((a, b) => a.start - b.start), blocks, hours: hours ? { from: hours.opens, to: hours.closes } : null,
    settings: { openFrom: clock(first), openTo: clock(last), step: STAFF_STEP, defaultDuration: rules.hold_minutes },
  };
}
export type FloorDay = ReturnType<typeof floorDay>;

/** Did somebody else change this reservation since it was shown? */
export const samePlanBooking = (a: PlanBooking | undefined, b: PlanBooking) =>
  Boolean(a) && (["start", "duration", "status", "name", "guests", "phone", "note"] as const).every((k) => a![k] === b[k]) && a!.tableIds.join() === b.tableIds.join();

// ---------- What the plan asks the server ----------
const start = z.number().int().min(0).max(1439), duration = z.number().int().min(STAFF_STEP).max(480), tableIds = z.array(z.string().max(80)).min(1).max(20).refine(unique), key = z.uuid();
export const planRequest = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open"), date: z.iso.date().optional() }),
  z.object({ type: z.literal("day"), date: z.iso.date() }),
  z.object({ type: z.literal("hours"), date: z.iso.date() }),
  z.object({ type: z.literal("layout"), floors: floorPlan, revision: z.number().int() }),
  z.object({ type: z.literal("import"), floors: floorPlan }),
  z.object({ type: z.literal("settings"), hold: z.coerce.number(), soon: z.coerce.number(), grid: z.coerce.number() }),
  z.object({ type: z.literal("save"), date: z.iso.date(), reservation: planBooking.extend({ start, duration, tableIds }), expected: planBooking.nullable() }),
  z.object({ type: z.literal("cancel"), date: z.iso.date(), id: key }),
  z.object({ type: z.literal("walkin"), date: z.iso.date(), table: z.string().max(80), guests: z.number().int().min(1).max(30) }),
  z.object({ type: z.literal("move"), date: z.iso.date(), id: key, expected: planBooking, tableIds }),
  z.object({ type: z.literal("reschedule"), date: z.iso.date(), id: key, expected: planBooking, start, duration, tableIds }),
  z.object({ type: z.literal("seat"), date: z.iso.date(), id: key }),
  z.object({ type: z.literal("finish"), date: z.iso.date(), id: key }),
  z.object({ type: z.literal("noshow"), date: z.iso.date(), id: key }),
]);
export type PlanRequest = z.output<typeof planRequest>;
