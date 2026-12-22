import "server-only";
import type { z } from "zod";
import { billLines, firstDay, INVOICE_MONTHS, invoiceNo, invoiceStatus, monthOf, monthPlus, totals, type BillLine } from "@/core/billing";
import type { invoiceLine, invoiceLineOff, invoiceMonth, invoicePaid, invoiceRef } from "@/core/billing-input";
import { dayPlus } from "@/core/hours";
import { asMember } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { rateOf, readBillingSettings, readPlans, readPrices, todayHere } from "./billing";
import { logForShop, type Tx } from "./menu";

/* Invoices of Klopa to the shops. A draft can be changed. Sending gives the number and freezes everything; PostgreSQL then refuses any change except "paid".
   Nothing is sent by email yet: the owner finds the invoice in the portal. */

export type Company = { name: string; address: string; jib: string; vat_no: string; email: string; account?: string; bank?: string };
type Status = "draft" | "sent" | "paid";

const rows = (tx: Tx) =>
  tx.selectFrom("invoices as i").innerJoin("branches as b", "b.id", "i.branch_id").innerJoin("cities as c", "c.id", "b.city_id").innerJoin("businesses as f", "f.id", "b.business_id")
    .select((e) => ["i.id", "i.branch_id", "i.month", "i.status", "i.lines", "i.year", "i.number", e.cast<string | null>("i.sent_on", "text").as("sent"), e.cast<string | null>("i.due_on", "text").as("due"), e.cast<string | null>("i.paid_on", "text").as("paid"), "i.vat_rate", "i.net", "i.vat", "i.total", "i.seller", "i.buyer", "b.slug", "b.name as shop", "b.address", "c.name as city", "f.name as business"]);
type Row = Awaited<ReturnType<ReturnType<typeof rows>["execute"]>>[number];

/** Drafts show the companies and VAT of this moment, sent invoices what was true when they were sent. */
async function full(tx: Tx, list: Row[]) {
  const settings = await readBillingSettings(tx), today = todayHere(), drafts = list.filter((r) => r.status === "draft").map((r) => r.branch_id);
  const crm = drafts.length ? await tx.selectFrom("shop_crm").select(["branch_id", "company", "address", "jib", "vat_no", "email"]).where("branch_id", "in", drafts).execute() : [];
  const seller: Company = { name: settings.name, address: settings.address, jib: settings.jib, vat_no: settings.vat_no, email: settings.email, account: settings.account, bank: settings.bank };
  return list.map((r) => {
    const lines = r.lines as BillLine[], c = crm.find((x) => x.branch_id === r.branch_id), draft = r.status === "draft";
    return {
      id: r.id, branch: r.branch_id, slug: r.slug, shop: r.shop, month: r.month, status: r.status as Status, shown: invoiceStatus(r, today), no: invoiceNo(r.number, r.year), sent: r.sent, due: r.due, paid: r.paid, lines,
      sum: draft ? totals(lines, rateOf(settings)) : { net: r.net!, rate: r.vat_rate!, vat: r.vat!, total: r.total! },
      seller: draft ? seller : (r.seller as Company),
      buyer: draft ? { name: c?.company || r.business, address: c?.address || `${r.address}, ${r.city}`, jib: c?.jib ?? "", vat_no: c?.vat_no ?? "", email: c?.email ?? "" } : (r.buyer as Company),
      /** Of a draft: is something missing on it? */
      missing: draft && !(c?.company && c.jib && c.email), ownMissing: draft && (!seller.jib || !seller.account),
    };
  });
}
export type Invoice = Awaited<ReturnType<typeof full>>[number];

/** The invoices of one shop, the newest first. The owner does not get drafts. */
export const shopInvoices = (me: string, branch: string) => asMember(me, async (tx) => full(tx, await rows(tx).where("i.branch_id", "=", branch).orderBy("i.month", "desc").execute()));

export const readInvoice = (me: string, id: string, branch?: string) =>
  asMember(me, async (tx) => (await full(tx, await rows(tx).where("i.id", "=", id).$if(Boolean(branch), (q) => q.where("i.branch_id", "=", branch!)).execute()))[0] ?? null);

/** Shops with something to pay for a finished month, and no invoice for it yet. */
async function waitingFor(tx: Tx, month: string) {
  if (month >= monthOf(todayHere())) return [];
  const prices = await readPrices(tx), has = new Set((await tx.selectFrom("invoices").select("branch_id").where("month", "=", month).execute()).map((i) => i.branch_id));
  return (await readPlans(tx)).filter((p) => p.status !== "pending" && p.status !== "rejected" && !has.has(p.id)).map((p) => ({ id: p.id, name: p.name, lines: billLines(p, p.lines, prices, month) })).filter((p) => totals(p.lines, 0).net > 0);
}

/** The page of one month. The month that still runs has only an estimate. */
export const readMonth = (me: string, wanted: string) =>
  asMember(me, async (tx) => {
    const today = todayHere(), now = monthOf(today), months = Array.from({ length: INVOICE_MONTHS }, (_, i) => monthPlus(now, -i)), month = months.includes(wanted) ? wanted : months[1], live = month === now;
    const prices = await readPrices(tx), rate = rateOf(await readBillingSettings(tx));
    const estimate = !live ? [] : (await readPlans(tx)).filter((p) => p.status !== "pending" && p.status !== "rejected").map((p) => { const lines = billLines(p, p.lines, prices, month); return { ...p, count: lines.length, sum: totals(lines, rate) }; }).filter((p) => p.count).sort((a, b) => b.sum.total - a.sum.total);
    const list = await full(tx, await rows(tx).where("i.month", "=", month).orderBy("i.year").orderBy("i.number").orderBy("b.name").execute());
    const open = await full(tx, await rows(tx).where("i.status", "=", "sent").execute());
    return { today, months, month, live, prices, rate, estimate, list, waiting: (await waitingFor(tx, month)).map((w) => w.name), late: open.filter((i) => i.shown === "overdue").reduce((n, i) => n + i.sum.total, 0) };
  });

/** For the first page of Admin and the list of shops: who owes, what is late, and is last month ready for invoices. */
export const readOpen = (me: string) =>
  asMember(me, async (tx) => {
    const month = monthPlus(monthOf(todayHere()), -1), open = await full(tx, await rows(tx).where("i.status", "=", "sent").orderBy("i.due_on").execute());
    return { month, waiting: (await waitingFor(tx, month)).length, drafts: Number((await tx.selectFrom("invoices").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "draft").executeTakeFirstOrThrow()).n), open };
  });

// ---------- By Admin ----------
/** Only one person at a time makes or sends invoices. So no number is used twice and none is left out. */
async function lock(tx: Tx) {
  if (!(await tx.selectFrom("billing_settings").select("id").forUpdate().executeTakeFirst())) throw new NotAllowed();
}

export const prepareInvoices = (me: string, { month }: z.output<typeof invoiceMonth>) =>
  asMember(me, async (tx) => {
    await lock(tx);
    const list = await waitingFor(tx, month);
    if (!list.length) throw new Refused("inv.nothing");
    await tx.insertInto("invoices").values(list.map((w) => ({ branch_id: w.id, month, lines: JSON.stringify(w.lines) }))).execute();
    await writeLog(tx, me, null, "invoices_prepared", { about: `${firstDay(month).slice(5, 7)}/${month.slice(0, 4)} (${list.length})` });
  });

async function send(tx: Tx, me: string, list: Row[]) {
  if (!list.length) throw new Refused("inv.nothing");
  const settings = await readBillingSettings(tx), today = todayHere(), year = Number(today.slice(0, 4)), at = new Date();
  let number = (await tx.selectFrom("invoices").select((e) => e.fn.max("number").as("n")).where("year", "=", year).executeTakeFirst())?.n ?? 0;
  for (const i of await full(tx, list)) {
    if (i.sum.net < 0) throw new Refused("error.negative");
    await tx.updateTable("invoices").set({
      status: "sent", year, number: ++number, sent_at: at, sent_on: today, due_on: dayPlus(today, settings.due_days), vat_rate: i.sum.rate, net: i.sum.net, vat: i.sum.vat, total: i.sum.total, seller: JSON.stringify(i.seller), buyer: JSON.stringify(i.buyer),
    }).where("id", "=", i.id).execute();
    await logForShop(tx, me, i.branch, "invoice_sent", invoiceNo(number, year));
  }
}
export const sendInvoices = (me: string, { month }: z.output<typeof invoiceMonth>) => asMember(me, async (tx) => { await lock(tx); await send(tx, me, await rows(tx).where("i.month", "=", month).where("i.status", "=", "draft").orderBy("b.name").execute()); });
export const sendInvoice = (me: string, { id }: z.output<typeof invoiceRef>) => asMember(me, async (tx) => { await lock(tx); await send(tx, me, await rows(tx).where("i.id", "=", id).where("i.status", "=", "draft").execute()); });

async function changeDraft(tx: Tx, id: string, change: (lines: BillLine[]) => BillLine[]) {
  await lock(tx);
  const draft = await tx.selectFrom("invoices").select("lines").where("id", "=", id).where("status", "=", "draft").executeTakeFirst();
  if (!draft) throw new Refused("inv.sentAlready");
  const lines = change(draft.lines as BillLine[]);
  if (totals(lines, 0).net < 0) throw new Refused("error.negative");
  await tx.updateTable("invoices").set({ lines: JSON.stringify(lines) }).where("id", "=", id).execute();
}
export const addInvoiceLine = (me: string, l: z.output<typeof invoiceLine>) => asMember(me, (tx) => changeDraft(tx, l.id, (lines) => { if (lines.length >= 40) throw new NotAllowed(); return [...lines, { kind: "manual", text: l.lineText, amount: l.amount }]; }));
/** Only a line that somebody wrote by hand. `was` is its text, in case the list changed meanwhile. */
export const removeInvoiceLine = (me: string, l: z.output<typeof invoiceLineOff>) =>
  asMember(me, (tx) => changeDraft(tx, l.id, (lines) => { const x = lines[l.n]; if (x?.kind !== "manual" || x.text !== l.was) throw new NotAllowed(); return lines.filter((_, n) => n !== l.n); }));
export const deleteInvoice = (me: string, { id }: z.output<typeof invoiceRef>) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("invoices").where("id", "=", id).where("status", "=", "draft").executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
    return "/invoices";
  });

export const setInvoicePaid = (me: string, p: z.output<typeof invoicePaid>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("invoices").set(p.paid ? { status: "paid", paid_on: todayHere() } : { status: "sent", paid_on: null }).where("id", "=", p.id).where("status", "=", p.paid ? "sent" : "paid").returning(["branch_id", "number", "year"]).executeTakeFirst();
    if (!done) throw new NotAllowed();
    await logForShop(tx, me, done.branch_id, p.paid ? "invoice_paid" : "invoice_unpaid", invoiceNo(done.number, done.year));
  });
