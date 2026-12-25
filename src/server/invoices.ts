import "server-only";
import type { z } from "zod";
import { billLines, byShop, firstDay, INVOICE_MONTHS, invoiceNo, invoiceStatus, monthOf, monthPlus, totals, type BillLine } from "@/core/billing";
import type { companyBilling, invoiceLine, invoiceLineOff, invoiceMonth, invoicePaid, invoiceRef } from "@/core/billing-input";
import { dayPlus } from "@/core/hours";
import { asMember } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { rateOf, readBillingSettings, readPlans, readPrices, todayHere } from "./billing";
import { logForShop, type Tx } from "./menu";

/* Invoices of Klopa to the shops. A draft can be changed. Sending gives the number and freezes everything; PostgreSQL then refuses any change except "paid".
   Nothing is sent by email yet: the owner finds the invoice in the portal.
   An invoice belongs to one shop (branch_id) or to a company with all of its shops (business_id). `invoice_shops` says which shops are on it. */

export type Company = { name: string; address: string; jib: string; vat_no: string; email: string; account?: string; bank?: string };
type Status = "draft" | "sent" | "paid";

const rows = (tx: Tx) =>
  tx.selectFrom("invoices as i").leftJoin("branches as b", "b.id", "i.branch_id").leftJoin("cities as c", "c.id", "b.city_id").innerJoin("businesses as f", (j) => j.on((e) => e("f.id", "=", e.fn.coalesce("i.business_id", "b.business_id"))))
    .select((e) => ["i.id", "i.branch_id", "i.month", "i.status", "i.lines", "i.year", "i.number", e.cast<string | null>("i.sent_on", "text").as("sent"), e.cast<string | null>("i.due_on", "text").as("due"), e.cast<string | null>("i.paid_on", "text").as("paid"), "i.vat_rate", "i.net", "i.vat", "i.total", "i.seller", "i.buyer", "i.business_id", "i.shops", "b.slug", "b.name as shop", "b.address", "c.name as city", "f.id as firm", "f.name as business"]);
type Row = Awaited<ReturnType<ReturnType<typeof rows>["execute"]>>[number];

/** Drafts show the companies and VAT of this moment, sent invoices what was true when they were sent. */
async function full(tx: Tx, list: Row[]) {
  if (!list.length) return []; // a manager has none, and may not read the settings below
  const settings = await readBillingSettings(tx), today = todayHere(), drafts = list.filter((r) => r.status === "draft"), alone = drafts.flatMap((r) => r.branch_id ?? []), firms = drafts.flatMap((r) => r.business_id ?? []);
  const crm = alone.length ? await tx.selectFrom("shop_crm").select(["branch_id as id", "company", "address", "jib", "vat_no", "email"]).where("branch_id", "in", alone).execute() : [];
  const ours = firms.length ? await tx.selectFrom("business_billing").select(["business_id as id", "company", "address", "jib", "vat_no", "email"]).where("business_id", "in", firms).execute() : [];
  const inside = firms.length ? await tx.selectFrom("invoice_shops as x").innerJoin("branches as b", "b.id", "x.branch_id").select(["x.invoice_id", "b.id", "b.name"]).where("x.invoice_id", "in", drafts.map((r) => r.id)).orderBy("b.name").execute() : [];
  const seller: Company = { name: settings.name, address: settings.address, jib: settings.jib, vat_no: settings.vat_no, email: settings.email, account: settings.account, bank: settings.bank };
  return list.map((r) => {
    const lines = r.lines as BillLine[], c = r.business_id ? ours.find((x) => x.id === r.business_id) : crm.find((x) => x.id === r.branch_id), draft = r.status === "draft";
    return {
      id: r.id, branch: r.branch_id, slug: r.slug, firm: r.firm,
      /** Whose invoice it is: the shop, or the company of a shared one. */
      shop: r.shop ?? r.business,
      /** The shops on a shared invoice. */
      together: r.business_id ? (draft ? inside.filter((x) => x.invoice_id === r.id).map(({ id, name }) => ({ id, name })) : (r.shops as { id: string; name: string }[])) : null,
      month: r.month, status: r.status as Status, shown: invoiceStatus(r, today), no: invoiceNo(r.number, r.year), sent: r.sent, due: r.due, paid: r.paid, lines,
      sum: draft ? totals(lines, rateOf(settings)) : { net: r.net!, rate: r.vat_rate!, vat: r.vat!, total: r.total! },
      seller: draft ? seller : (r.seller as Company),
      buyer: draft ? { name: c?.company || r.business, address: c?.address || (r.address ? `${r.address}, ${r.city}` : ""), jib: c?.jib ?? "", vat_no: c?.vat_no ?? "", email: c?.email ?? "" } : (r.buyer as Company),
      /** Of a draft: is something missing on it? */
      missing: draft && !(c?.company && c.jib && c.email), ownMissing: draft && (!seller.jib || !seller.account),
    };
  });
}
export type Invoice = Awaited<ReturnType<typeof full>>[number];

/** Only invoices that this shop is on, alone or with its company. */
const withShop = (tx: Tx, branch: string) => rows(tx).where("i.id", "in", tx.selectFrom("invoice_shops").select("invoice_id").where("branch_id", "=", branch));
/** The invoices of one shop, the newest first. The owner does not get drafts. */
export const shopInvoices = (me: string, branch: string) => asMember(me, async (tx) => full(tx, await withShop(tx, branch).orderBy("i.month", "desc").execute()));
/** The shared invoices of one company, or of all companies of this owner. PostgreSQL shows each person only their own. */
export const sharedInvoices = (me: string, business?: string) =>
  asMember(me, async (tx) => full(tx, await rows(tx).where("i.business_id", "is not", null).$if(Boolean(business), (q) => q.where("i.business_id", "=", business!)).orderBy("i.month", "desc").orderBy("f.name").limit(24).execute()));

export const readInvoice = (me: string, id: string, branch?: string) =>
  asMember(me, async (tx) => (await full(tx, await (branch ? withShop(tx, branch) : rows(tx)).where("i.id", "=", id).execute()))[0] ?? null);

/** Shops with something to pay for a finished month, and no invoice for it yet. */
async function waitingFor(tx: Tx, month: string) {
  if (month >= monthOf(todayHere())) return [];
  const prices = await readPrices(tx), has = new Set((await tx.selectFrom("invoice_shops").select("branch_id").where("month", "=", month).execute()).map((i) => i.branch_id));
  return (await readPlans(tx)).filter((p) => p.status !== "pending" && p.status !== "rejected" && !has.has(p.id)).map((p) => ({ id: p.id, name: p.name, lines: billLines(p, p.lines, prices, month) })).filter((p) => totals(p.lines, 0).net > 0);
}

/** The same as future invoices. Shops of a company with a shared invoice go together. If the company already has one for this month, a shop that is left gets its own. */
async function invoicesFor(tx: Tx, month: string) {
  const list = await waitingFor(tx, month);
  if (!list.length) return [];
  const firms = await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").innerJoin("business_billing as x", "x.business_id", "f.id").select(["b.id", "f.id as firm", "f.name"]).where("x.together", "=", true)
    .where((e) => e.not(e.exists(e.selectFrom("invoices as i").select("i.id").whereRef("i.business_id", "=", "f.id").where("i.month", "=", month)))).execute();
  const ready: { branch: string | null; business: string | null; name: string; shops: typeof list }[] = [];
  for (const shop of list) {
    const firm = firms.find((f) => f.id === shop.id), group = firm && ready.find((r) => r.business === firm.firm);
    if (group) group.shops.push(shop);
    else ready.push(firm ? { branch: null, business: firm.firm, name: firm.name, shops: [shop] } : { branch: shop.id, business: null, name: shop.name, shops: [shop] });
  }
  return ready;
}

/** The page of one month. The month that still runs has only an estimate. */
export const readMonth = (me: string, wanted: string) =>
  asMember(me, async (tx) => {
    const today = todayHere(), now = monthOf(today), months = Array.from({ length: INVOICE_MONTHS }, (_, i) => monthPlus(now, -i)), month = months.includes(wanted) ? wanted : months[1], live = month === now;
    const prices = await readPrices(tx), rate = rateOf(await readBillingSettings(tx));
    const estimate = !live ? [] : (await readPlans(tx)).filter((p) => p.status !== "pending" && p.status !== "rejected").map((p) => { const lines = billLines(p, p.lines, prices, month); return { ...p, count: lines.length, sum: totals(lines, rate) }; }).filter((p) => p.count).sort((a, b) => b.sum.total - a.sum.total);
    const list = await full(tx, await rows(tx).where("i.month", "=", month).orderBy("i.year").orderBy("i.number").orderBy((e) => e.fn.coalesce("b.name", "f.name")).execute());
    const open = await full(tx, await rows(tx).where("i.status", "=", "sent").execute());
    return { today, months, month, live, prices, rate, estimate, list, waiting: (await invoicesFor(tx, month)).map((w) => (w.business ? `${w.name} (${w.shops.map((s) => s.name).join(", ")})` : w.name)), late: open.filter((i) => i.shown === "overdue").reduce((n, i) => n + i.sum.total, 0) };
  });

/** For the first page of Admin and the list of shops: who owes, what is late, and is last month ready for invoices. */
export const readOpen = (me: string) =>
  asMember(me, async (tx) => {
    const month = monthPlus(monthOf(todayHere()), -1), open = await full(tx, await rows(tx).where("i.status", "=", "sent").orderBy("i.due_on").execute());
    return { month, waiting: (await invoicesFor(tx, month)).length, drafts: Number((await tx.selectFrom("invoices").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "draft").executeTakeFirstOrThrow()).n), open };
  });

// ---------- By Admin ----------
/** Only one person at a time makes or sends invoices. So no number is used twice and none is left out. */
async function lock(tx: Tx) {
  if (!(await tx.selectFrom("billing_settings").select("id").forUpdate().executeTakeFirst())) throw new NotAllowed();
}

export const prepareInvoices = (me: string, { month }: z.output<typeof invoiceMonth>) =>
  asMember(me, async (tx) => {
    await lock(tx);
    const list = await invoicesFor(tx, month);
    if (!list.length) throw new Refused("inv.nothing");
    for (const w of list) {
      const lines = w.shops.flatMap((s) => (w.business ? s.lines.map((l) => ({ ...l, shop: s.id })) : s.lines));
      const { id } = await tx.insertInto("invoices").values({ branch_id: w.branch, business_id: w.business, month, lines: JSON.stringify(lines) }).returning("id").executeTakeFirstOrThrow();
      await tx.insertInto("invoice_shops").values(w.shops.map((s) => ({ branch_id: s.id, month, invoice_id: id }))).execute();
    }
    await writeLog(tx, me, null, "invoices_prepared", { about: `${firstDay(month).slice(5, 7)}/${month.slice(0, 4)} (${list.length})` });
  });

/** In the activity of the shop, or of the company when the invoice is shared. */
const logInvoice = (tx: Tx, me: string, i: { branch: string | null; firm: string; shop: string }, action: string, no: string) => (i.branch ? logForShop(tx, me, i.branch, action, no) : writeLog(tx, me, i.firm, action, { about: `${no} (${i.shop})` }));

async function send(tx: Tx, me: string, list: Row[]) {
  if (!list.length) throw new Refused("inv.nothing");
  const settings = await readBillingSettings(tx), today = todayHere(), year = Number(today.slice(0, 4)), at = new Date();
  let number = (await tx.selectFrom("invoices").select((e) => e.fn.max("number").as("n")).where("year", "=", year).executeTakeFirst())?.n ?? 0;
  for (const i of await full(tx, list)) {
    if (i.sum.net < 0) throw new Refused("error.negative");
    await tx.updateTable("invoices").set({
      status: "sent", year, number: ++number, sent_at: at, sent_on: today, due_on: dayPlus(today, settings.due_days), vat_rate: i.sum.rate, net: i.sum.net, vat: i.sum.vat, total: i.sum.total, seller: JSON.stringify(i.seller), buyer: JSON.stringify(i.buyer), shops: i.together && JSON.stringify(i.together),
    }).where("id", "=", i.id).execute();
    await logInvoice(tx, me, i, "invoice_sent", invoiceNo(number, year));
  }
}
export const sendInvoices = (me: string, { month }: z.output<typeof invoiceMonth>) => asMember(me, async (tx) => { await lock(tx); await send(tx, me, await rows(tx).where("i.month", "=", month).where("i.status", "=", "draft").orderBy((e) => e.fn.coalesce("b.name", "f.name")).execute()); });
export const sendInvoice = (me: string, { id }: z.output<typeof invoiceRef>) => asMember(me, async (tx) => { await lock(tx); await send(tx, me, await rows(tx).where("i.id", "=", id).where("i.status", "=", "draft").execute()); });

async function changeDraft(tx: Tx, id: string, change: (lines: BillLine[], /** The shops of a shared invoice. */ shops: string[]) => BillLine[]) {
  await lock(tx);
  const draft = await tx.selectFrom("invoices").select(["lines", "business_id"]).where("id", "=", id).where("status", "=", "draft").executeTakeFirst();
  if (!draft) throw new Refused("inv.sentAlready");
  const shops = draft.business_id ? (await tx.selectFrom("invoice_shops").select("branch_id as id").where("invoice_id", "=", id).execute()) : [], lines = change(draft.lines as BillLine[], shops.map((s) => s.id));
  // A discount belongs to one shop or to the whole company, and never takes more than there is.
  if (totals(lines, 0).net < 0 || byShop(lines, shops).shops.some((s) => s.net < 0)) throw new Refused("error.negative");
  await tx.updateTable("invoices").set({ lines: JSON.stringify(lines) }).where("id", "=", id).execute();
}
export const addInvoiceLine = (me: string, l: z.output<typeof invoiceLine>) => asMember(me, (tx) => changeDraft(tx, l.id, (lines, shops) => { if (lines.filter((x) => x.kind === "manual").length >= 40 || (l.lineShop && !shops.includes(l.lineShop))) throw new NotAllowed(); return [...lines, { kind: "manual", text: l.lineText, amount: l.amount, ...(l.lineShop && { shop: l.lineShop }) }]; }));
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
    const done = await tx.updateTable("invoices").set(p.paid ? { status: "paid", paid_on: todayHere() } : { status: "sent", paid_on: null }).where("id", "=", p.id).where("status", "=", p.paid ? "sent" : "paid").returning("id").executeTakeFirst();
    if (!done) throw new NotAllowed();
    const [i] = await full(tx, await rows(tx).where("i.id", "=", p.id).execute());
    await logInvoice(tx, me, i, p.paid ? "invoice_paid" : "invoice_unpaid", i.no);
  });

// ---------- One invoice for a company ----------
const NO_BILLING = { together: false, company: "", address: "", jib: "", vat_no: "", email: "" };
/** For Admin. Before it is filled in, it offers what all shops of the company have in common. */
export const readCompanyBilling = (me: string, business: string) =>
  asMember(me, async (tx) => {
    const saved = await tx.selectFrom("business_billing").select(["together", "company", "address", "jib", "vat_no", "email"]).where("business_id", "=", business).executeTakeFirst();
    if (saved) return saved;
    const shops = await tx.selectFrom("shop_crm as c").innerJoin("branches as b", "b.id", "c.branch_id").select(["c.company", "c.address", "c.jib", "c.vat_no", "c.email"]).where("b.business_id", "=", business).execute();
    const same = (key: keyof (typeof shops)[number]) => { const all = new Set(shops.map((s) => s[key]).filter(Boolean)); return all.size === 1 ? [...all][0] : ""; };
    return { ...NO_BILLING, company: same("company"), address: same("address"), jib: same("jib"), vat_no: same("vat_no"), email: same("email") };
  });
export const saveCompanyBilling = (me: string, c: z.output<typeof companyBilling>) =>
  asMember(me, async (tx) => {
    await lock(tx); // not while somebody prepares invoices
    const values = { together: c.together, company: c.firm, address: c.bill_address, jib: c.jib, vat_no: c.vat_no, email: c.email }, before = await tx.selectFrom("business_billing").select("together").where("business_id", "=", c.business).executeTakeFirst();
    await tx.insertInto("business_billing").values({ business_id: c.business, ...values }).onConflict((x) => x.column("business_id").doUpdateSet(values)).execute();
    if ((before?.together ?? false) !== c.together) await writeLog(tx, me, c.business, c.together ? "invoices_together" : "invoices_apart");
  });
/** Companies with several shops, for the page "Invoices": does each one get one invoice for all? */
export const readSharing = (me: string) =>
  asMember(me, async (tx) => {
    const all = await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").leftJoin("business_billing as x", "x.business_id", "f.id").select(["f.id", "f.name", "x.together", "b.name as shop"]).orderBy("f.name").orderBy("f.id").orderBy("b.name").execute();
    return [...Map.groupBy(all, (r) => r.id).values()].map((list) => ({ id: list[0].id, name: list[0].name, together: Boolean(list[0].together), shops: list.map((r) => r.shop) })).filter((f) => f.shops.length > 1 || f.together);
  });
/** Somebody may ask for an old copy, so this goes back further than the page "Invoices". */
const OVERVIEW_MONTHS = 24;
/** What all shops of a company cost in one month, whether their invoices are shared, separate or not made yet.
 *  Lines of an invoice count as they are on it. Only shops without an invoice are calculated now. */
export const companyMonth = (me: string, business: string, wanted?: string) =>
  asMember(me, async (tx) => {
    const today = todayHere(), now = monthOf(today), months = Array.from({ length: OVERVIEW_MONTHS }, (_, i) => monthPlus(now, -i)), month = wanted === undefined || !months.includes(wanted) ? now : wanted;
    const settings = await readBillingSettings(tx), prices = await readPrices(tx), saved = await tx.selectFrom("business_billing").select(["company", "address", "jib", "vat_no", "email"]).where("business_id", "=", business).executeTakeFirst();
    const firm = await tx.selectFrom("businesses").select("name").where("id", "=", business).executeTakeFirstOrThrow(), mine = new Set((await tx.selectFrom("branches").select("id").where("business_id", "=", business).execute()).map((b) => b.id));
    // An invoice belongs to the company that got it. A shop that came later was on the invoice of its old company.
    const billed = new Set((await tx.selectFrom("invoice_shops").select("branch_id").where("month", "=", month).execute()).map((x) => x.branch_id));
    const invoices = (await full(tx, await rows(tx).where("i.month", "=", month).orderBy("i.number").execute())).filter((i) => i.firm === business);
    const made = invoices.flatMap((i) => (i.together ? i.together.map((s) => ({ ...s, lines: i.lines.filter((l) => l.shop === s.id) })) : [{ id: i.branch!, name: i.shop, lines: i.lines.map((l): BillLine => ({ ...l, shop: i.branch! })) }]));
    const rest = (await readPlans(tx)).filter((p) => mine.has(p.id) && !billed.has(p.id) && p.status !== "pending" && p.status !== "rejected").map((p) => ({ id: p.id, name: p.name, lines: billLines(p, p.lines, prices, month).map((l): BillLine => ({ ...l, shop: p.id })) })).filter((p) => p.lines.length);
    const all = [...made, ...rest].sort((a, b) => a.name.localeCompare(b.name)), whole = invoices.flatMap((i) => (i.together ? i.lines.filter((l) => !i.together!.some((s) => s.id === l.shop)) : []));
    const sums = [...invoices.map((i) => i.sum), ...(rest.length ? [totals(rest.flatMap((p) => p.lines), rateOf(settings))] : [])], add = (key: "net" | "vat" | "total") => sums.reduce((n, x) => n + x[key], 0);
    return {
      today, months, month, live: month === now, invoices, /** Shops whose amount is calculated now. */ open: rest.map((p) => p.name),
      shops: all.map(({ id, name }) => ({ id, name })), lines: [...all.flatMap((p) => p.lines), ...whole],
      sum: { net: add("net"), rate: Math.max(0, ...sums.map((x) => x.rate)), vat: add("vat"), total: add("total") },
      seller: { name: settings.name, address: settings.address, jib: settings.jib, vat_no: settings.vat_no, email: settings.email } as Company,
      buyer: { name: saved?.company || firm.name, address: saved?.address ?? "", jib: saved?.jib ?? "", vat_no: saved?.vat_no ?? "", email: saved?.email ?? "" } as Company,
    };
  });
export type CompanyMonth = Awaited<ReturnType<typeof companyMonth>>;
/** For the page of one shop in Admin: the company whose shared invoice it is on. */
export const sharedBy = (me: string, branch: string) =>
  asMember(me, async (tx) => (await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").innerJoin("business_billing as x", "x.business_id", "f.id").select(["f.id", "f.name"]).where("b.id", "=", branch).where("x.together", "=", true).executeTakeFirst()) ?? null);
