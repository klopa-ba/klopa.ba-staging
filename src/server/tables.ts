import "server-only";
import type { z } from "zod";
import { addTables as addToPlan, moveTable, type Floor } from "@/core/floor";
import type { changedTable, newTables, tableRef } from "@/core/order-input";
import { CLOSED } from "@/core/orders";
import { asMember } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { hostWork, type Loaded } from "./bookings";
import { readPlan, savePlan } from "./floor";
import type { Tx } from "./menu";
import { oneOrderAtATime } from "./orders";

/* Tables for orders. They are the same tables as on the floor plan of the reservations, so a new one also appears there. */

/** Tables with the code that is inside the QR code. */
export const readTables = (me: string, branch: string) =>
  asMember(me, (db) => db.selectFrom("shop_tables").select(["id", "name", "area", "seats", "code"]).where("branch_id", "=", branch).where("removed", "=", false).orderBy("position").execute());
export type ShopTable = Awaited<ReturnType<typeof readTables>>[number];

const EMPTY = "Sala";
/** Changes the plan and saves it with all its checks: nobody loses a reservation or an open order. */
const onPlan = (me: string, branch: string, change: (floors: Floor[]) => Floor[], after?: (tx: Tx, l: Loaded) => Promise<unknown>) =>
  hostWork(me, branch, async (tx, l) => {
    const { floors, revision } = await readPlan(tx, branch, EMPTY);
    await savePlan(tx, l, me, branch, change(floors), revision, EMPTY);
    await after?.(tx, l);
  });
const taken = (floors: Floor[], name: string, but?: string) => floors.some((f) => f.tables.some((t) => t.num === name && t.id !== but));

export const addTables = (me: string, d: z.output<typeof newTables>) =>
  onPlan(me, d.branch, (floors) => {
    const names = Array.from({ length: d.count }, (_, i) => String(d.first + i));
    if (names.some((n) => taken(floors, n))) throw new Refused("error.tableTaken");
    if (floors.flatMap((f) => f.tables).length + d.count > 300) throw new Refused("error.numbers");
    return addToPlan(floors, names, d.seats, d.area);
  });

export const changeTable = (me: string, d: z.output<typeof changedTable>) =>
  onPlan(me, d.branch, (floors) => {
    if (!floors.some((f) => f.tables.some((t) => t.id === d.id))) throw new NotAllowed();
    if (taken(floors, d.number, d.id)) throw new Refused("error.tableTaken");
    return moveTable(floors, d.id, { num: d.number, seats: d.seats }, d.area);
  }, (tx) => tx.updateTable("orders").set({ table_name: d.number, area: d.area }).where("branch_id", "=", d.branch).where("table_id", "=", d.id).where("status", "not in", CLOSED).execute());

export const deleteTable = (me: string, d: z.output<typeof tableRef>) => onPlan(me, d.branch, (floors) => floors.map((f) => ({ ...f, tables: f.tables.filter((t) => t.id !== d.id) })));

/** The printed code stops working, and with it every visit that began with it. */
export const newCode = (me: string, d: z.output<typeof tableRef>) =>
  asMember(me, async (tx) => {
    await oneOrderAtATime(tx, d.branch);
    if (await tx.selectFrom("orders").select("id").where("branch_id", "=", d.branch).where("table_id", "=", d.id).where("status", "not in", CLOSED).executeTakeFirst()) throw new Refused("table.inUse");
    const done = await tx.updateTable("shop_tables").set({ code: crypto.randomUUID().replaceAll("-", "") }).where("branch_id", "=", d.branch).where("id", "=", d.id).where("removed", "=", false).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
  });
