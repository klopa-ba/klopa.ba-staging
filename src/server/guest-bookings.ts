import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { z } from "zod";
import { BOOKINGS_COOKIE, savedSecrets, withSecret } from "@/core/booking-links";
import { endOf, freeTables, isAhead, phoneKey, pickTable, problem, shownStatus, suggestTables, tablesFit, type guestBooking } from "@/core/bookings";
import { localTime } from "@/core/hours";
import { isLang, LANG_COOKIE, translator, type Lang } from "@/i18n/texts";
import { systemDb } from "@/db";
import { Refused } from "./accounts";
import { hasAlready, loadShop, oneAtATime, readBookings, setTables, type Tx } from "./bookings";
import { readPlan } from "./floor";
import { forgetOldEmails, tellBooking } from "./guest-mail";

/* Guests have no account and no rights in the database, so the server does this for them after all checks.
   A guest has a private link for each reservation. This device remembers the links in a cookie that scripts cannot read. */

const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");
const mySecrets = async () => savedSecrets((await cookies()).get(BOOKINGS_COOKIE)?.value);
const work = <T>(run: (tx: Tx) => Promise<T>) => systemDb().transaction().execute(run);
const openShop = (tx: Tx, slug: string) => tx.selectFrom("branches").select(["id", "name", "phone"]).where("slug", "=", slug).where("status", "=", "active").executeTakeFirst();

/** My reservation, if this device knows its private link. */
async function mine(tx: Tx, branch: string, id: string, hashes: string[]) {
  const row = hashes.length ? await tx.selectFrom("bookings").select(["at", "email"]).where("id", "=", id).where("branch_id", "=", branch).where("secret_hash", "in", hashes).executeTakeFirst() : undefined;
  const found = row && (await readBookings(tx, branch, row.at.getTime(), row.at.getTime() + 1)).find((b) => b.id === id);
  return found && { ...found, email: row.email };
}

/** What the form needs. The guest learns only which tables are taken, never by whom. */
export async function readForGuest(slug: string, lang: Lang, edit?: string) {
  const hashes = (await mySecrets()).map(hash);
  return work(async (tx) => {
    const shop = await openShop(tx, slug);
    if (!shop) return null;
    const now = Date.now(), l = await loadShop(tx, shop.id, now), old = edit ? await mine(tx, shop.id, edit, hashes) : undefined;
    if (edit && !(old && isAhead(old, now))) return null;
    return {
      now, phone: shop.phone, floors: (await readPlan(tx, shop.id, translator(lang)("floor.default"))).floors,
      shop: { ...l.shop, busy: l.shop.busy.filter((b) => !edit || b.id !== edit).map(({ start, end, guests, tableIds }) => ({ start, end, guests, tableIds })) },
      old: old && { id: old.id, at: old.at, day: localTime(new Date(old.at)).day, duration: old.duration, guests: old.guests, name: old.name, phone: old.phone, email: old.email, note: old.note, area: old.area, tableIds: old.tableIds },
    };
  });
}
export type GuestBookingData = NonNullable<Awaited<ReturnType<typeof readForGuest>>>;

/** A new reservation, or a change of my own one. */
export async function reserve(d: z.output<typeof guestBooking>): Promise<{ status: "pending" | "confirmed"; at: number }> {
  if (d.website) return { status: "pending", at: d.at }; // a program: it gets an answer, but nothing is saved
  const secret = randomBytes(24).toString("base64url"), hashes = (await mySecrets()).map(hash);
  const chosen = (await cookies()).get(LANG_COOKIE)?.value, lang = isLang(chosen) ? chosen : "bs";
  const { status, id } = await work(async (tx) => {
    const shop = await openShop(tx, d.slug);
    if (!shop) throw new Refused("book.off");
    await oneAtATime(tx, shop.id);
    const now = Date.now(), key = phoneKey(d.phone), l = await loadShop(tx, shop.id, now), day = localTime(new Date(d.at)).day;
    const old = d.id ? await mine(tx, shop.id, d.id, hashes) : undefined;
    if (d.id && !(old && isAhead(old, now))) throw new Refused("book.changed");
    if (await tx.selectFrom("phone_blocks").select("id").where("phone_key", "=", key).where((e) => e.or([e("branch_id", "is", null), e("branch_id", "=", shop.id)])).executeTakeFirst()) throw new Refused("book.blocked");
    const a = { at: d.at, guests: d.guests, duration: old?.duration ?? l.shop.rules.hold_minutes, skip: old?.id };
    const wrong = problem(l.shop, { day, at: d.at, guests: d.guests, already: old?.guests }, { now, duration: a.duration, skip: old?.id });
    if (wrong) throw new Refused(wrong);
    if (hasAlready(l, key, day, old?.id)) throw new Refused("book.already");

    // The tables that the guest wants, then the old ones, then the part of the shop, then whatever fits.
    if (d.tables.length && !tablesFit(l.shop, a, d.tables)) throw new Refused("book.fitTables");
    const near = d.area ? pickTable({ ...l.shop, tables: freeTables(l.shop, a).filter((t) => t.area === d.area) }, a) : null;
    const keep = old && d.area === old.area && tablesFit(l.shop, a, old.tableIds) ? old.tableIds : null;
    const tables = d.tables.length ? d.tables : (keep ?? (near ? [near] : suggestTables(l.shop, a)));
    if (!tables.length) throw new Refused("book.taken");
    const same = old?.status === "confirmed" && old.at === d.at && old.guests === d.guests && old.area === d.area && tables.length === old.tableIds.length && tables.every((t) => old.tableIds.includes(t));
    const asked = d.tables.length > 0 || d.area !== "", answer = same || (l.shop.rules.auto && tables.length === 1 && !asked) ? ("confirmed" as const) : ("pending" as const);

    const values = { at: new Date(d.at), duration: a.duration, guests: d.guests, name: d.name, phone: d.phone, phone_key: key, note: d.note, area: d.area, email: d.email, lang, status: answer, answered_at: answer === "confirmed" ? new Date(now) : null };
    const id = old?.id ?? randomUUID();
    if (old) await tx.updateTable("bookings").set(values).where("id", "=", id).execute();
    else await tx.insertInto("bookings").values({ id, branch_id: shop.id, ...values, source: "guest", secret_hash: hash(secret) }).execute();
    await setTables(tx, shop.id, id, tables, !old);
    return { status: answer, id };
  });
  await tellBooking(id, status);
  await forgetOldEmails();
  if (!d.id) await remember(secret);
  return { status, at: d.at };
}

export async function remember(secret: string) {
  const jar = await cookies();
  jar.set(BOOKINGS_COOKIE, withSecret(jar.get(BOOKINGS_COOKIE)?.value, secret), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: Boolean(process.env.VERCEL) });
}

/** My reservations on this device: coming ones and the last ones. */
export async function myReservations() {
  const secrets = await mySecrets();
  if (!secrets.length) return [];
  return work(async (tx) => {
    const rows = await tx.selectFrom("bookings as b").innerJoin("branches as s", "s.id", "b.branch_id")
      .select(["b.id", "b.secret_hash", "b.at", "b.duration", "b.guests", "b.note", "b.status", "b.reason", "b.closed_by", "b.created_at", "b.answered_at", "b.seated_at", "b.completed_at", "s.slug", "s.name", "s.address", "s.phone", "s.logo_text", "s.color", "s.status as shop_status", "s.paused"])
      .where("b.secret_hash", "in", secrets.map(hash)).orderBy("b.at").execute();
    const tables = rows.length
      ? await tx.selectFrom("booking_tables as x").innerJoin("shop_tables as t", (j) => j.onRef("t.branch_id", "=", "x.branch_id").onRef("t.id", "=", "x.table_id")).select(["x.booking_id", "t.name"]).where("x.booking_id", "in", rows.map((r) => r.id)).orderBy("x.position").execute()
      : [];
    const now = Date.now();
    return rows.map((r) => {
      const times = { status: r.status as "pending", at: r.at.getTime(), duration: r.duration, seatedAt: r.seated_at?.getTime() ?? null, completedAt: r.completed_at?.getTime() ?? null };
      return {
        id: r.id, createdAt: r.created_at.getTime(), answeredAt: r.answered_at?.getTime() ?? null, yes: r.status === "confirmed", no: r.closed_by === "shop" && (r.status === "declined" || r.status === "cancelled"), secret: secrets.find((s) => hash(s) === r.secret_hash)!, at: times.at, end: endOf(times), shown: shownStatus(times, now), ahead: isAhead(times, now), guests: r.guests, note: r.note, reason: r.reason as "full" | "closed" | "other" | null,
        tables: tables.filter((t) => t.booking_id === r.id).map((t) => t.name), canChange: r.shop_status === "active" && !r.paused.includes("reservations"),
        shop: { slug: r.slug, name: r.name, address: r.address, phone: r.phone, logo_text: r.logo_text, color: r.color },
      };
    });
  });
}
export type MyReservation = Awaited<ReturnType<typeof myReservations>>[number];

/** What the page of a shop shows before anybody opens the form. */
export async function guestBox(slug: string) {
  const mine = (await myReservations()).filter((b) => b.shop.slug === slug && b.ahead);
  const shop = await work(async (tx) => {
    const s = await tx.selectFrom("branches as b").leftJoin("booking_rules as r", "r.branch_id", "b.id").select(["b.id", "b.paused", "r.auto"]).where("b.slug", "=", slug).where("b.status", "=", "active").executeTakeFirst();
    if (!s) return null;
    const service = await tx.selectFrom("branch_services").select("service").where("branch_id", "=", s.id).where("service", "=", "reservations").executeTakeFirst();
    const table = await tx.selectFrom("shop_tables").select("id").where("branch_id", "=", s.id).where("removed", "=", false).where("reservable", "=", true).limit(1).executeTakeFirst();
    return { on: Boolean(service), paused: s.paused.includes("reservations"), auto: s.auto ?? false, tables: Boolean(table) };
  });
  return { on: false, paused: false, auto: false, tables: false, ...shop, mine };
}
export type GuestBox = Awaited<ReturnType<typeof guestBox>>;

export async function cancelMine(d: { id: string }) {
  const hashes = (await mySecrets()).map(hash);
  await work(async (tx) => {
    const row = hashes.length ? await tx.selectFrom("bookings").select("branch_id").where("id", "=", d.id).where("secret_hash", "in", hashes).executeTakeFirst() : undefined;
    if (!row) throw new Refused("book.changed");
    await oneAtATime(tx, row.branch_id);
    const b = await mine(tx, row.branch_id, d.id, hashes);
    if (!b || !isAhead(b, Date.now())) throw new Refused("book.changed");
    await tx.updateTable("bookings").set({ status: "cancelled", closed_by: "guest", answered_at: new Date() }).where("id", "=", d.id).execute();
  });
}
