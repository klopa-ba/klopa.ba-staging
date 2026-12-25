import "server-only";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { sql } from "kysely";
import QRCode from "qrcode";
import type { z } from "zod";
import type { Role } from "@/core/accounts";
import { hasNumber, phoneKey } from "@/core/bookings";
import type { Place } from "@/core/codes";
import { localTime, MIN, moment, openUntil } from "@/core/hours";
import {
  ALERT_DAYS, BILL_DAYS, billKey, cardNo, earns, findAlerts, isFull, isOn, maskPhone, sameDay, showNo, STAFF_DAYS, uses, worth,
  type CardFilter, type CardStatus, type LogKind, type LogLine, type Program, type RewardKind, type Rules,
} from "@/core/loyalty";
import type { alertCheck, cardFix, cardSet, handStamp, lineUndo, logFilter, loyaltyRules, newCard, workerPhone } from "@/core/loyalty-input";
import { plain } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { shortName } from "@/core/reviews";
import { asMember, asSystem, asVisitor, systemDb } from "@/db";
import type { TextKey } from "@/i18n/texts";
import { NotAllowed, Refused } from "./accounts";
import { logForShop, readHours, type Tx } from "./menu";

/* Loyalty cards. PostgreSQL lets the staff only read them. Every change goes through this file, which first checks who asks,
   and every change writes a line in the log. The rules without a database are in src/core/loyalty.ts. */

const DAY = 24 * 60 * MIN;
/** Two changes of cards in one shop never happen at the same moment. The trigger that numbers the log takes the same lock. */
const oneAtATime = (tx: Tx, branch: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`loyalty:${branch}`}, 0))`.execute(tx);

// ---------- The programme ----------
const PROGRAM = ["r.branch_id", "r.earn_in", "r.use_in", "r.goal", "r.min_spend", "r.kind", "r.value", "d.id as dish", "d.name_bs", "d.name_en", "d.price"] as const;
type ProgramRow = { earn_in: string; use_in: string; goal: number; min_spend: number; kind: string; value: number; dish: string | null; name_bs: string | null; name_en: string | null; price: number | null };
const programOf = (r: ProgramRow): Program => ({ earnIn: r.earn_in as Place, useIn: r.use_in as Place, goal: r.goal, minSpend: r.min_spend, kind: r.kind as RewardKind, value: r.value, dish: r.dish ? { id: r.dish, name_bs: r.name_bs!, name_en: r.name_en!, price: r.price! } : null });

/** The programmes that run in these shops. A shop without one is missing. */
export async function readPrograms(db: Tx, branches: string[]): Promise<Map<string, Program>> {
  if (!branches.length) return new Map();
  const rows = await db.selectFrom("loyalty_rules as r").leftJoin("dishes as d", (j) => j.onRef("d.id", "=", "r.dish_id").on("d.draft", "=", false)).select(PROGRAM)
    .where("r.branch_id", "in", branches).where(sql<boolean>`private.has_function(r.branch_id, 'loyalty')`).execute();
  return new Map(rows.map((r) => [r.branch_id, programOf(r)]));
}
const programIn = async (tx: Tx, branch: string) => (await readPrograms(tx, [branch])).get(branch) ?? null;
/** For guests. Null when the shop has no loyalty programme now. */
export const getProgram = (branch: string) => asVisitor((db) => programIn(db, branch));
/** For the staff, for example on the cards for the tables. */
export const getStaffProgram = (me: string, branch: string) => asMember(me, (db) => programIn(db, branch));

async function rulesOf(tx: Tx, branch: string): Promise<Rules | null> {
  const r = await tx.selectFrom("loyalty_rules as r").leftJoin("dishes as d", (j) => j.onRef("d.id", "=", "r.dish_id").on("d.draft", "=", false)).select([...PROGRAM, "r.need_code", "r.need_bill", "r.day_limit"]).where("r.branch_id", "=", branch).executeTakeFirst();
  return r ? { ...programOf(r), needCode: r.need_code, needBill: r.need_bill, dayLimit: r.day_limit } : null;
}
/** Null: the owner has not saved any rules yet, so nothing runs. */
export const getRules = (me: string, branch: string) => asMember(me, (tx) => rulesOf(tx, branch));

// ---------- Cards and the log ----------
/** Cards with the name and phone of the guest: from the profile, or written on a printed card. Needs all rights. */
const cards = (tx: Tx) => tx.selectFrom("loyalty_cards as c").leftJoin("customers as x", "x.user_id", "c.customer_id").leftJoin("users as u", "u.id", "c.customer_id")
  .select(["c.id", "c.branch_id", "c.no", "c.old", "c.secret", "c.customer_id", "c.status", "c.stamps", "c.visits", "c.redeemed", "c.saved", "c.last_at", "c.joined_at",
    sql<string>`coalesce(u.name, c.name)`.as("name"), sql<string>`coalesce(x.phone, c.phone)`.as("phone"), sql<string>`coalesce(x.phone_key, c.phone_key)`.as("phone_key")]);
type Card = Awaited<ReturnType<ReturnType<typeof cards>["execute"]>>[number];
const cardOf = (tx: Tx, branch: string, customer: string) => cards(tx).where("c.branch_id", "=", branch).where("c.customer_id", "=", customer).where("c.status", "<>", "removed").executeTakeFirst();

type Who = { id: string; name: string; role: Role | "klopa" };
type Extra = { change?: number; bill?: string; order_id?: string; spent?: number; value?: number; why?: string; ref?: number; late?: boolean };
const write = (tx: Tx, branch: string, c: Pick<Card, "id" | "no" | "stamps"> | null, what: LogKind, by: Who | "auto" | "guest", x: Extra = {}) =>
  tx.insertInto("loyalty_log").values({
    branch_id: branch, at: new Date(), what, card_id: c?.id ?? null, no: c?.no ?? "", stamps: c && what !== "refused" ? c.stamps : null, ...x, ...(x.bill ? { bill_key: billKey(x.bill) } : {}),
    ...(typeof by === "string" ? { role: by } : { role: by.role === "klopa" ? "klopa" : "staff", user_id: by.id, who: by.role === "klopa" ? "Klopa" : by.name }),
  }).execute();
type Change = Partial<Pick<Card, "no" | "old" | "secret" | "stamps" | "visits" | "redeemed" | "saved" | "last_at" | "status">>;
/** Changes the card, also in `c`, so the next line of the log has the new number of stamps. */
async function change(tx: Tx, c: Card, values: Change) {
  Object.assign(c, values);
  await tx.updateTable("loyalty_cards").set(values).where("id", "=", c.id).execute();
}
async function freeNo(tx: Tx): Promise<string> {
  for (;;) {
    const no = cardNo(randomInt(1_000_000, 10_000_000));
    if (!(await tx.selectFrom("loyalty_cards").select("id").where((e) => e.or([e("no", "=", no), sql<boolean>`${no} = any (old)`])).executeTakeFirst())) return no;
  }
}
async function open(tx: Tx, branch: string, who: Who | "auto", guest: { customer: string } | { name: string; phone: string }): Promise<Card> {
  const values = "customer" in guest ? { customer_id: guest.customer } : { name: guest.name, phone: guest.phone, phone_key: phoneKey(guest.phone) };
  const { id } = await tx.insertInto("loyalty_cards").values({ branch_id: branch, no: await freeNo(tx), joined_at: new Date(), ...values }).returning("id").executeTakeFirstOrThrow();
  const c = await cards(tx).where("c.id", "=", id).executeTakeFirstOrThrow();
  await write(tx, branch, c, "new", who);
  return c;
}
/** Did this bill already give a stamp, or pay a reward, in the last 60 days? */
const billUsed = async (tx: Tx, branch: string, bill: string, kinds: LogKind[]) =>
  Boolean(billKey(bill) && (await tx.selectFrom("loyalty_log").select("id").where("branch_id", "=", branch).where("bill_key", "=", billKey(bill)).where("what", "in", kinds).where("undone", "=", false).where("at", ">", new Date(Date.now() - BILL_DAYS * DAY)).executeTakeFirst()));
/** When a stamp is taken back, the one before it is the last again. */
const lastStamp = async (tx: Tx, card: string) => (await tx.selectFrom("loyalty_log").select((e) => e.fn.max("at").as("at")).where("card_id", "=", card).where("what", "in", ["stamp", "manual"]).where("undone", "=", false).executeTakeFirst())?.at ?? null;
const markUndone = (tx: Tx, id: string) => tx.updateTable("loyalty_log").set({ undone: true }).where("id", "=", id).execute();

// ---------- The code on the phone of the guest ----------
/** Four digits that change every minute. */
const codeAt = (c: Pick<Card, "secret">, at: number) => String(createHmac("sha256", c.secret).update(String(Math.floor(at / MIN))).digest().readUInt32BE(0) % 10_000).padStart(4, "0");
/** The code of the minute before still works. */
const codeFits = (c: Pick<Card, "secret">, text: string) => /^\d{4}$/.test(text) && [0, MIN].some((ago) => timingSafeEqual(Buffer.from(text), Buffer.from(codeAt(c, Date.now() - ago))));
const picture = (no: string) => QRCode.toDataURL(showNo(no), { width: 420, margin: 1 });

// ---------- Orders that are picked up or delivered ----------
export type Reward = { card: string; stamps: number; cut: number };
/** The reward that the customer ticked in the cart. The caller holds the lock of the orders. `food` is after the promo code, `shown` what the page showed. */
export async function takeReward(tx: Tx, branch: string, customer: string, channel: string, wanted: boolean, food: number, items: { dish: string; unit: number }[], shown: number): Promise<Reward | null> {
  if (!wanted) { if (shown) throw new Refused("cart.newTotal"); return null; }
  await oneAtATime(tx, branch);
  const program = await programIn(tx, branch), c = await cardOf(tx, branch, customer), cut = program ? worth(program, food, items) : 0;
  if (!program || !uses(program, [channel], channel) || !c || !isFull(c, program.goal) || !cut) throw new Refused("loy.notReady");
  if (cut !== shown) throw new Refused("cart.newTotal");
  return { card: c.id, stamps: program.goal, cut };
}
/** Takes the stamps off the card, after the order got its number. */
export async function payReward(tx: Tx, branch: string, r: Reward, order: { id: string; number: number | null }) {
  const c = await cards(tx).where("c.id", "=", r.card).executeTakeFirstOrThrow();
  await change(tx, c, { stamps: c.stamps - r.stamps, redeemed: c.redeemed + 1, saved: c.saved + r.cut });
  await write(tx, branch, c, "reward", "guest", { change: -r.stamps, value: r.cut, bill: orderNo(order.number), order_id: order.id });
}

/** After every change of an order for pickup or delivery: a completed and paid order gives a stamp, one that is not paid after all loses it,
    and a declined, unfulfilled or cancelled one returns the reward. Needs all rights. */
export async function followOrder(tx: Tx, id: string) {
  const o = await tx.selectFrom("orders").select(["id", "branch_id", "number", "channel", "customer_id", "status", "paid_at", "total", "fee", "reward_card", "reward_stamps", "reward_cut", "stamped"]).where("id", "=", id).executeTakeFirst();
  if (!o || o.channel === "tables") return;
  const paid = o.status === "completed" && o.paid_at !== null, lost = o.reward_stamps > 0 && ["rejected", "unfulfilled", "cancelled"].includes(o.status);
  if (paid === o.stamped && !lost) return;
  await oneAtATime(tx, o.branch_id);
  const bill = orderNo(o.number), now = new Date();
  if (lost) {
    const c = o.reward_card ? await cards(tx).where("c.id", "=", o.reward_card).executeTakeFirst() : undefined;
    if (c) {
      await change(tx, c, { stamps: c.stamps + o.reward_stamps, redeemed: Math.max(0, c.redeemed - 1), saved: Math.max(0, c.saved - o.reward_cut) });
      await write(tx, o.branch_id, c, "back", "auto", { change: o.reward_stamps, bill, order_id: o.id });
    }
    await tx.updateTable("orders").set({ reward_stamps: 0, reward_back: Boolean(c) }).where("id", "=", o.id).execute();
  }
  if (paid && !o.stamped && o.customer_id) {
    const program = await programIn(tx, o.branch_id), spent = o.total - o.fee + o.reward_cut;
    if (!program || !earns(program, [o.channel], o.channel) || spent < program.minSpend) return;
    const known = await cardOf(tx, o.branch_id, o.customer_id);
    if ((known && (known.status !== "active" || sameDay(known.last_at, now))) || (await billUsed(tx, o.branch_id, bill, ["manual", "stamp"]))) return;
    const c = known ?? (await open(tx, o.branch_id, "auto", { customer: o.customer_id }));
    await change(tx, c, { stamps: c.stamps + 1, visits: c.visits + 1, last_at: now });
    await write(tx, o.branch_id, c, "stamp", "auto", { change: 1, bill, order_id: o.id, spent });
    await tx.updateTable("orders").set({ stamped: true }).where("id", "=", o.id).execute();
  }
  if (!paid && o.stamped) {
    const line = await tx.selectFrom("loyalty_log").select(["id", "n", "card_id"]).where("order_id", "=", o.id).where("what", "=", "stamp").where("undone", "=", false).executeTakeFirst(), c = line?.card_id ? await cards(tx).where("c.id", "=", line.card_id).executeTakeFirst() : undefined;
    if (line && c) {
      await markUndone(tx, line.id);
      const taken = Math.min(1, c.stamps); // the reward may have been used meanwhile
      await change(tx, c, { stamps: c.stamps - taken, visits: Math.max(0, c.visits - 1), last_at: await lastStamp(tx, c.id) });
      await write(tx, o.branch_id, c, "undo", "auto", { change: -taken, ref: line.n, bill, order_id: o.id });
    }
    await tx.updateTable("orders").set({ stamped: false }).where("id", "=", o.id).execute();
  }
}

// ---------- The guest ----------
const SHOWN = (c: Card) => ({ id: c.id, no: c.no, status: c.status as CardStatus, stamps: c.stamps });
export type MyCard = ReturnType<typeof SHOWN>;
/** My card in one shop, or null. */
export const myCard = async (me: string, branch: string): Promise<MyCard | null> => { const c = await cardOf(systemDb() as unknown as Tx, branch, me); return c ? SHOWN(c) : null; };
/** All my cards in shops that still have a programme. */
export const myCards = (me: string) =>
  systemDb().transaction().execute(async (tx) => {
    const mine = await cards(tx).where("c.customer_id", "=", me).where("c.status", "<>", "removed").orderBy("c.stamps", "desc").orderBy("c.joined_at").execute(), ids = mine.map((c) => c.branch_id);
    if (!ids.length) return [];
    const programs = await readPrograms(tx, ids), shops = await tx.selectFrom("branches").select(["id", "slug", "name", "color"]).where("id", "in", ids).where("status", "=", "active").execute();
    const services = await tx.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", ids).execute();
    return mine.flatMap((c) => {
      const shop = shops.find((s) => s.id === c.branch_id), program = programs.get(c.branch_id);
      return shop && program && isOn(program, services.filter((s) => s.branch_id === c.branch_id).map((s) => s.service)) ? [{ shop, program, card: SHOWN(c), lastAt: c.last_at?.getTime() ?? c.joined_at.getTime() }] : [];
    });
  });
/** What the guest shows to the waiter: the number as a QR code, and the code of this minute. */
export async function showCard(me: string, id: string) {
  const c = await cards(systemDb() as unknown as Tx).where("c.id", "=", id).where("c.customer_id", "=", me).where("c.status", "=", "active").executeTakeFirst(), now = Date.now();
  return c ? { no: showNo(c.no), code: codeAt(c, now), left: Math.ceil((MIN - (now % MIN)) / 1000), picture: await picture(c.no) } : null;
}
/** A guest who had printed cards made a profile with the same phone number: the cards are now in the app. */
export const adoptCards = (tx: Tx, me: string, key: string) =>
  tx.updateTable("loyalty_cards").set({ customer_id: me, name: "", phone: "", phone_key: "" }).where("customer_id", "is", null).where("phone_key", "=", key).where("status", "<>", "removed")
    .where((e) => e.not(e.exists(e.selectFrom("loyalty_cards as o").select("o.id").whereRef("o.branch_id", "=", "loyalty_cards.branch_id").where("o.customer_id", "=", me).where("o.status", "<>", "removed")))).execute();

// ---------- The shop: reading ----------
async function rightsIn(tx: Tx, me: string, branch: string) {
  const { rows: [r] } = await sql<{ hosts: boolean; manages: boolean; owner: boolean; admin: boolean }>`select private.hosts_branch(${branch}) as hosts, private.manages_branch(${branch}) as manages, private.pays_for(${branch}) as owner, private.is_admin() as admin`.execute(tx);
  if (!r.hosts) throw new NotAllowed();
  return { ...r, who: { id: me, name: (await tx.selectFrom("users").select("name").where("id", "=", me).executeTakeFirstOrThrow()).name, role: r.admin ? "klopa" : r.owner ? "owner" : r.manages ? "manager" : "waiter" } as Who };
}
/** Reads with the names of guests, after the check that this person works here. */
const reading = <T>(me: string, branch: string, manager: boolean, run: (tx: Tx) => Promise<T>) =>
  asMember(me, async (tx) => { const r = await rightsIn(tx, me, branch); if (manager && !r.manages) throw new NotAllowed(); return asSystem(tx, () => run(tx)); });

const view = (c: Card) => ({ id: c.id, no: c.no, old: c.old, inApp: c.customer_id !== null, name: c.name ? shortName(c.name) : "–", phone: maskPhone(c.phone), status: c.status as CardStatus, stamps: c.stamps, visits: c.visits, redeemed: c.redeemed, saved: c.saved, lastAt: c.last_at?.getTime() ?? null, joinedAt: c.joined_at.getTime() });
export type CardView = ReturnType<typeof view>;

/** The list of cards with the numbers above it. */
export const readCards = (me: string, branch: string, f: { q: string; only: CardFilter; size: number }) =>
  reading(me, branch, false, async (tx) => {
    const all = await cards(tx).where("c.branch_id", "=", branch).execute(), goal = (await rulesOf(tx, branch))?.goal ?? 8, q = plain(f.q.trim()), digits = f.q.replace(/\D/g, "");
    const fits: Record<CardFilter, (c: Card) => boolean> = { all: (c) => c.status !== "removed", ready: (c) => isFull(c, goal), print: (c) => c.status !== "removed" && !c.customer_id, blocked: (c) => c.status === "blocked", removed: (c) => c.status === "removed" };
    const found = all.filter(fits[f.only]).filter((c) => !q || plain(c.name).includes(q) || (digits.length > 2 && ([c.no, ...c.old].some((x) => x.includes(digits)) || hasNumber(c.phone_key, f.q)))).sort((a, b) => b.stamps - a.stamps || b.visits - a.visits || a.no.localeCompare(b.no));
    const live = all.filter(fits.all), back = live.filter((c) => c.visits > 1).length, sum = (key: "redeemed" | "saved") => all.reduce((n, c) => n + c[key], 0);
    return { goal, list: found.slice(0, f.size).map(view), more: Math.max(0, found.length - f.size), counts: Object.fromEntries(Object.entries(fits).map(([k, fit]) => [k, all.filter(fit).length])) as Record<CardFilter, number>, members: live.length, back, used: sum("redeemed"), saved: sum("saved") };
  });
export type CardList = Awaited<ReturnType<typeof readCards>>;

const LINE = ["l.id", "l.n", "l.at", "l.card_id", "l.no", "l.what", "l.role", "l.user_id", "l.who", "l.change", "l.stamps", "l.bill", "l.spent", "l.value", "l.why", "l.ref", "l.late", "l.undone", "l.order_id"] as const;
const lines = (tx: Tx, branch: string) => tx.selectFrom("loyalty_log as l").select(LINE).where("l.branch_id", "=", branch);
type LineRow = Awaited<ReturnType<ReturnType<typeof lines>["execute"]>>[number];
/** Who did it, for the filter: an account, "auto", "guest" or "klopa". The name only for invented lines without an account. */
const byOf = (l: Pick<LineRow, "role" | "user_id" | "who">) => (l.role === "staff" ? l.user_id ?? l.who : l.role);
const canUndo = (l: LineRow) => !l.undone && l.card_id !== null && (l.what === "manual" || (l.what === "reward" && l.role !== "guest"));
async function lineViews(tx: Tx, rows: LineRow[]) {
  const ids = [...new Set(rows.flatMap((l) => l.card_id ?? []))], names = new Map(ids.length ? (await cards(tx).where("c.id", "in", ids).execute()).map((c) => [c.id, c.name ? shortName(c.name) : "–"]) : []);
  return rows.map((l) => ({ id: l.id, n: l.n, at: l.at.getTime(), card: l.card_id, no: l.no, guest: l.card_id ? names.get(l.card_id) ?? "–" : "", what: l.what as LogKind, role: l.role, who: l.who, change: l.change, stamps: l.stamps, bill: l.bill, spent: l.spent, value: l.value, why: l.why, ref: l.ref, late: l.late, undone: l.undone, canUndo: canUndo(l) }));
}
export type LineView = Awaited<ReturnType<typeof lineViews>>[number];

/** One card with its last lines. Null when it is not a card of this shop. */
export const readCard = (me: string, branch: string, id: string) =>
  reading(me, branch, false, async (tx) => {
    const c = await cards(tx).where("c.id", "=", id).where("c.branch_id", "=", branch).executeTakeFirst();
    if (!c) return null;
    const log = lines(tx, branch).where("l.card_id", "=", id), n = Number((await tx.selectFrom("loyalty_log").select((e) => e.fn.countAll<string>().as("n")).where("card_id", "=", id).executeTakeFirstOrThrow()).n);
    return { ...view(c), log: await lineViews(tx, await log.orderBy("l.n", "desc").limit(12).execute()), lines: n, picture: await picture(c.no) };
  });
export type OpenCard = NonNullable<Awaited<ReturnType<typeof readCard>>>;

/** The unusual things of the last 14 days, for each shop. With the rights of the person: only managers get them. */
export async function alertsOf(tx: Tx, branches: string[]) {
  const from = new Date(Date.now() - ALERT_DAYS * DAY), out = new Map<string, ReturnType<typeof findAlerts>>();
  if (!branches.length) return out;
  const rows = await tx.selectFrom("loyalty_log as l").select([...LINE, "l.branch_id"]).where("l.branch_id", "in", branches)
    .where((e) => e.or([e.and([e("l.at", ">", from), e("l.what", "in", ["manual", "refused", "reward"])]),
      e.and([e("l.what", "in", ["stamp", "manual"]), e("l.card_id", "in", e.selectFrom("loyalty_log as r").select("r.card_id").where("r.what", "=", "reward").where("r.role", "=", "staff").where("r.at", ">", from).where("r.card_id", "is not", null))])])).orderBy("l.n").execute();
  const checked = await tx.selectFrom("loyalty_checked").select(["branch_id", "alert"]).where("branch_id", "in", branches).execute(), goals = new Map((await tx.selectFrom("loyalty_rules").select(["branch_id", "goal"]).where("branch_id", "in", branches).execute()).map((r) => [r.branch_id, r.goal]));
  for (const b of branches) {
    const list = rows.filter((l) => l.branch_id === b).map((l): LogLine => ({ id: l.id, at: l.at.getTime(), card: l.card_id, what: l.what as LogKind, role: l.role, by: byOf(l), who: l.who, why: l.why, late: l.late, undone: l.undone }));
    out.set(b, findAlerts(list, goals.get(b) ?? 8, from.getTime(), checked.filter((c) => c.branch_id === b).map((c) => c.alert)));
  }
  return out;
}
/** With the name on the card, for the page of the owner. */
export const readAlerts = (me: string, branch: string) =>
  reading(me, branch, true, async (tx) => {
    const list = (await alertsOf(tx, [branch])).get(branch)!, ids = list.flatMap((a) => a.card ?? []), found = new Map(ids.length ? (await cards(tx).where("c.id", "in", ids).execute()).map((c) => [c.id, view(c)]) : []);
    return list.map((a) => ({ ...a, guest: a.card ? found.get(a.card)?.name ?? "" : "", no: a.card ? found.get(a.card)?.no ?? "" : "" }));
  });
export type AlertView = Awaited<ReturnType<typeof readAlerts>>[number];

export type LogFilter = z.output<typeof logFilter>;
const EXPORT = 20_000;
/** The log, newest first. Without `size` everything that fits the filter, for Excel. */
export const readLoyaltyLog = (me: string, branch: string, f: LogFilter, size = EXPORT) =>
  reading(me, branch, true, async (tx) => {
    let q = lines(tx, branch);
    if (f.what) q = q.where("l.what", "=", f.what);
    if (f.card) q = q.where("l.card_id", "=", f.card);
    if (f.days) q = q.where("l.at", ">", new Date(Date.now() - f.days * DAY));
    if (f.by) q = q.where(sql<boolean>`case when l.role = 'staff' then coalesce(l.user_id::text, l.who) else l.role end = ${f.by}`);
    const rows = await q.orderBy("l.n", "desc").limit(size + 1).execute();
    const people = await tx.selectFrom("loyalty_log").select(["role", "user_id", (e) => e.fn.max("who").as("who")]).where("branch_id", "=", branch).groupBy(["role", "user_id", sql`case when user_id is null then who end`]).execute();
    const card = f.card ? await tx.selectFrom("loyalty_cards").select("no").where("id", "=", f.card).where("branch_id", "=", branch).executeTakeFirst() : undefined;
    return { list: await lineViews(tx, rows.slice(0, size)), more: rows.length > size, people: people.map((p) => ({ id: byOf({ ...p, who: p.who ?? "" }), role: p.role, who: p.who ?? "" })), card: card?.no ?? "" };
  });

/** Everybody who can give stamps here, with their last 30 days. The account signs, so there is no PIN. */
export const readWorkers = (me: string, branch: string) =>
  reading(me, branch, true, async (tx) => {
    const { rows } = await sql<{ id: string; name: string; role: Role; phone: string | null; hand: string; cards: string; rewards: string; refused: string }>`
      select u.id, u.name, case when bool_or(m.role = 'owner') then 'owner' when bool_or(m.role = 'manager') then 'manager' else 'waiter' end as role, max(s.phone) as phone,
        coalesce(max(x.hand), 0) as hand, coalesce(max(x.cards), 0) as cards, coalesce(max(x.rewards), 0) as rewards, coalesce(max(x.refused), 0) as refused
      from branches b join memberships m on m.business_id = b.business_id and (m.branch_id is null or m.branch_id = b.id) and m.role in ('owner', 'manager', 'waiter') join users u on u.id = m.user_id and not u.disabled
      left join loyalty_staff s on s.branch_id = b.id and s.user_id = u.id
      left join lateral (select count(*) filter (where what = 'manual') as hand, count(distinct card_id) filter (where what = 'manual') as cards, count(*) filter (where what = 'reward') as rewards, count(*) filter (where what = 'refused') as refused
        from loyalty_log l where l.branch_id = b.id and l.user_id = u.id and not l.undone and l.at > ${new Date(Date.now() - STAFF_DAYS * DAY)}) x on true
      where b.id = ${branch} group by u.id, u.name order by bool_or(m.role = 'owner') desc, u.name`.execute(tx);
    return rows.map((r) => ({ ...r, phone: r.phone ?? "", hand: Number(r.hand), cards: Number(r.cards), rewards: Number(r.rewards), refused: Number(r.refused) }));
  });
export type Worker = Awaited<ReturnType<typeof readWorkers>>[number];

// ---------- The shop: changes ----------
/** One change after another. `owner`: only the owner or Klopa. A refused try is saved in the log, and only then the person reads why. */
async function work<T>(me: string, branch: string, owner: boolean, run: (tx: Tx, who: Who) => Promise<T | { refused: TextKey }>): Promise<T> {
  const done = await asMember(me, async (tx) => {
    const r = await rightsIn(tx, me, branch);
    if (owner && !r.owner) throw new NotAllowed();
    return asSystem(tx, async () => { await oneAtATime(tx, branch); return run(tx, r.who); });
  });
  if (typeof done === "object" && done !== null && "refused" in done) throw new Refused(done.refused);
  return done as T;
}
const find = async (tx: Tx, a: { branch: string; id: string }) => {
  const c = await cards(tx).where("c.id", "=", a.id).where("c.branch_id", "=", a.branch).executeTakeFirst();
  if (!c || c.status === "removed") throw new NotAllowed();
  return c;
};

/** A stamp or a reward by hand: for guests who order from a waiter, by phone or at the table, and pay at the cash register of the shop. */
export const giveByHand = (me: string, d: z.output<typeof handStamp>) =>
  work(me, d.branch, false, async (tx, who): Promise<string | { refused: TextKey }> => {
    const program = await programIn(tx, d.branch), rules = await rulesOf(tx, d.branch), stop = (refused: TextKey) => ({ refused });
    if (!program || !rules) return stop("loy.off");
    const c = await cards(tx).where("c.no", "=", d.cardNo).where("c.branch_id", "=", d.branch).where("c.status", "<>", "removed").executeTakeFirst();
    if (!c) return stop((await tx.selectFrom("loyalty_cards").select("id").where("branch_id", "=", d.branch).where(sql<boolean>`${d.cardNo} = any (old)`).executeTakeFirst()) ? "loy.no.old" : "loy.no.card");
    const refuse = async (why: TextKey) => { await write(tx, d.branch, c, "refused", who, { why, bill: d.bill }); return stop(why); };
    if (d.use) {
      if (rules.useIn === "online") return stop("loy.no.place");
      if (c.stamps < rules.goal) return stop("loy.no.stamps");
      if (rules.kind === "dish" && !rules.dish) return stop("loy.no.dish");
      if (!d.spent) return stop("loy.no.spent");
    } else if (d.spent < rules.minSpend || !d.spent) return stop(d.spent ? "loy.no.small" : "loy.no.spent");
    if (c.status !== "active") return refuse("loy.no.blocked");
    const own = await tx.selectFrom("loyalty_staff").select("phone_key").where("branch_id", "=", d.branch).where("user_id", "=", who.id).executeTakeFirst();
    if (own && own.phone_key === c.phone_key) return refuse("loy.no.own");
    if (rules.needBill && billKey(d.bill).length < 2) return stop("loy.no.noBill");
    if (rules.needCode && c.customer_id && !codeFits(c, d.guestCode)) return refuse("loy.no.code");
    if (await billUsed(tx, d.branch, d.bill, d.use ? ["reward"] : ["manual", "stamp"])) return refuse("loy.no.bill");
    if (d.use) {
      const value = rules.dish ? Math.min(d.spent, rules.dish.price) : worth(rules, d.spent, []);
      await change(tx, c, { stamps: c.stamps - rules.goal, redeemed: c.redeemed + 1, saved: c.saved + value });
      await write(tx, d.branch, c, "reward", who, { change: -rules.goal, bill: d.bill, spent: d.spent, value });
      return shortName(c.name || "–");
    }
    const now = new Date();
    if (sameDay(c.last_at, now)) return refuse("loy.no.today");
    if (who.role !== "owner" && who.role !== "klopa") {
      const { n } = await tx.selectFrom("loyalty_log").select((e) => e.fn.countAll<string>().as("n")).where("branch_id", "=", d.branch).where("user_id", "=", who.id).where("what", "=", "manual").where("undone", "=", false).where("at", ">=", new Date(moment(localTime(now).day, 0))).executeTakeFirstOrThrow();
      if (Number(n) >= rules.dayLimit) return refuse("loy.no.limit");
    }
    const { hours, closedDays } = await readHours(tx, d.branch), late = hours.length > 0 && openUntil(hours, closedDays.map((x) => x.day), now) === null;
    await change(tx, c, { stamps: c.stamps + 1, visits: c.visits + 1, last_at: now });
    await write(tx, d.branch, c, "manual", who, { change: 1, bill: d.bill, spent: d.spent, late });
    return shortName(c.name || "–");
  });

/** A card for a guest. With a Klopa profile it appears in the app, otherwise it is printed. */
export const addCard = (me: string, d: z.output<typeof newCard>) =>
  work(me, d.branch, false, async (tx, who): Promise<{ id: string; no: string }> => {
    if (!(await programIn(tx, d.branch))) throw new Refused("loy.off");
    const key = phoneKey(d.phone), has = await cards(tx).where("c.branch_id", "=", d.branch).where("c.status", "<>", "removed").where(sql<boolean>`coalesce(x.phone_key, c.phone_key) = ${key}`).executeTakeFirst();
    if (has) throw new Refused("loy.no.has");
    const customer = await tx.selectFrom("customers").select("user_id").where("phone_key", "=", key).executeTakeFirst();
    const c = await open(tx, d.branch, who, customer ? { customer: customer.user_id } : { name: d.name, phone: d.phone });
    return { id: c.id, no: showNo(c.no) };
  });

export const fixStamps = (me: string, d: z.output<typeof cardFix>) =>
  work(me, d.branch, true, async (tx, who) => {
    const c = await find(tx, d), by = d.stamps - c.stamps;
    if (!by) throw new Refused("error.stamps");
    await change(tx, c, { stamps: d.stamps, ...(by > 0 ? { visits: c.visits + by } : {}) });
    await write(tx, d.branch, c, by > 0 ? "plus" : "minus", who, { change: by, why: d.why });
  });
/** Gives the new number of a lost card. */
export const setCard = (me: string, d: z.output<typeof cardSet>) =>
  work(me, d.branch, true, async (tx, who): Promise<string> => {
    const c = await find(tx, d);
    if (d.to === "swap") {
      const old = c.no;
      await change(tx, c, { no: await freeNo(tx), old: [...c.old, old], secret: randomUUID() });
      await write(tx, d.branch, c, "swap", who, { why: showNo(old) });
      return showNo(c.no);
    }
    if (c.status === d.to) throw new Refused("board.changed");
    await change(tx, c, { status: d.to });
    await write(tx, d.branch, c, ({ active: "open", blocked: "block", removed: "remove" } as const)[d.to], who, { why: d.why });
    return "";
  });
/** Takes back a stamp or a reward that was given by hand. The line stays, crossed out, and a new one says who did it. */
export const undoLine = (me: string, d: z.output<typeof lineUndo>) =>
  work(me, d.branch, true, async (tx, who) => {
    const l = await lines(tx, d.branch).where("l.id", "=", d.id).executeTakeFirst();
    if (!l || !canUndo(l)) throw new Refused("board.changed");
    const c = await cards(tx).where("c.id", "=", l.card_id!).executeTakeFirstOrThrow();
    await markUndone(tx, l.id);
    const by = l.what === "manual" ? -Math.min(1, c.stamps) : -l.change;
    await change(tx, c, { stamps: c.stamps + by, ...(l.what === "manual" ? { visits: Math.max(0, c.visits - 1), last_at: await lastStamp(tx, c.id) } : { redeemed: Math.max(0, c.redeemed - 1), saved: Math.max(0, c.saved - (l.value ?? 0)) }) });
    await write(tx, d.branch, c, "undo", who, { change: by, ref: l.n });
  });
export const checkAlert = (me: string, d: z.output<typeof alertCheck>) =>
  work(me, d.branch, true, (tx, who) => tx.insertInto("loyalty_checked").values({ branch_id: d.branch, alert: d.alert, user_id: who.id }).onConflict((c) => c.doNothing()).execute());

/** `text` is how the page writes the rules, for the log. */
export const saveRules = (me: string, d: z.output<typeof loyaltyRules>, text: (r: Rules) => string) =>
  asMember(me, async (tx) => {
    const r = await rightsIn(tx, me, d.branch);
    if (!r.owner) throw new NotAllowed();
    await asSystem(tx, async () => {
      if (d.values.dish_id && !(await tx.selectFrom("dishes").select("id").where("id", "=", d.values.dish_id).where("branch_id", "=", d.branch).where("draft", "=", false).where("weekdays", "is", null).executeTakeFirst())) throw new Refused("error.reward");
      await oneAtATime(tx, d.branch);
      await tx.insertInto("loyalty_rules").values({ branch_id: d.branch, ...d.values }).onConflict((c) => c.column("branch_id").doUpdateSet(d.values)).execute();
      await write(tx, d.branch, null, "rules", r.who, { why: text((await rulesOf(tx, d.branch))!).slice(0, 200) });
    });
    await logForShop(tx, me, d.branch, "loyalty_rules", "");
  });
/** Empty takes the number away. */
export const saveWorkerPhone = (me: string, d: z.output<typeof workerPhone>) =>
  work(me, d.branch, true, async (tx) => {
    const works = await tx.selectFrom("branches as b").innerJoin("memberships as m", "m.business_id", "b.business_id").select("m.user_id").where("b.id", "=", d.branch).where("m.user_id", "=", d.user).where((e) => e.or([e("m.branch_id", "is", null), e("m.branch_id", "=", d.branch)])).executeTakeFirst();
    if (!works) throw new NotAllowed();
    if (!d.workerPhone) await tx.deleteFrom("loyalty_staff").where("branch_id", "=", d.branch).where("user_id", "=", d.user).execute();
    else { const values = { phone: d.workerPhone, phone_key: phoneKey(d.workerPhone) }; await tx.insertInto("loyalty_staff").values({ branch_id: d.branch, user_id: d.user, ...values }).onConflict((c) => c.columns(["branch_id", "user_id"]).doUpdateSet(values)).execute(); }
  });
