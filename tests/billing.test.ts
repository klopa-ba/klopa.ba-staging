import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { byService, byShop, openLines, PAID_SERVICES, packageOf, monthly, shareOf } from "@/core/billing";
import * as form from "@/core/billing-input";
import { servicesPublished, servicesRequest } from "@/core/admin-input";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Subscriptions, free months and invoices with the real server code and the rules of PostgreSQL. For the code it is the 22nd of December 2026.
   The amounts are calculated by hand: see the comments. PostgreSQL has its own clock, so what works "now" is tested with lines that are long over or never end. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const bill = await import("@/server/billing"), { renameCompany, renameOwner } = await import("@/server/companies"), inv = await import("@/server/invoices"), shops = await import("@/server/admin-shops"), manage = await import("@/server/manage-shops"), { Refused, NotAllowed } = await import("@/server/accounts"), { readShopNews } = await import("@/server/shop-news"), { getPublicShop } = await import("@/server/menu"), { switchLanguage } = await import("@/server/languages"), { shopFrames } = await import("@/server/shop-frame"), { readNews } = await import("@/server/overview"), { applicationChoices } = await import("@/server/applications");

const [ROMA, PANONIKA, HAN, NANE, PARK] = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000010${n}`), NOV = "2026-11", DEC = "2026-12";
let db: PGlite, empty: Blob, me: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from subscription_lines; delete from shop_billing;
    insert into subscription_lines (branch_id, package, service, price, from_day) values
      ('${ROMA}', 'sales', null, 5900, '2026-10-01'), ('${PANONIKA}', null, 'menu', 900, '2026-10-10'), ('${PANONIKA}', null, 'tables', 1900, '2026-10-10'),
      ('${HAN}', null, 'menu', 900, '2026-11-11'), ('${HAN}', null, 'orders', 2000, '2026-11-11'), ('${NANE}', 'start', null, 1700, '2026-10-05'), ('${NANE}', null, 'reservations', 1200, '2026-11-20'),
      ('${PARK}', null, 'menu', 900, '2026-11-01'), ('${PARK}', null, 'reservations', 1200, '2026-11-01');
    insert into shop_billing (branch_id, free_until) values ('${ROMA}', '2026-10-31'), ('${PANONIKA}', '2026-11-15'), ('${PARK}', '2026-12-31')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T11:00:00Z") });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
}, 30_000);

const refused = (key: TextKey) => new Refused(key), admin = () => me["klopa.admin"], owner = () => me["roma.vlasnik"];
const plan = async (shop: string) => (await bill.readBilling(admin(), shop)).plan;
const short = async (shop: string) => (await plan(shop)).lines.map((l) => `${l.ref} ${l.from}${l.to ? `–${l.to}` : ""} ${l.price}`).sort();
const prepared = async () => { await inv.prepareInvoices(admin(), { month: NOV }); return (await inv.readMonth(admin(), NOV)).list; };
const of = (list: Awaited<ReturnType<typeof prepared>>, shop: string) => list.find((i) => i.branch === shop)!;
const company = (change = {}) => bill.saveKlopa(admin(), form.klopaCompany.parse({ name: "Klopa d.o.o.", address: "Test 1", jib: "4200000000001", vat_no: "", account: "111 222", bank: "Banka", email: "", due_days: "15", ...change }));
/** One query as this person or as a visitor, undone afterwards. */
async function as(who: string, query: string, values: unknown[] = []) {
  let rows: Record<string, unknown>[] = [], changed = 0;
  await db.transaction(async (tx) => {
    if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [me[who]]);
    await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
    const r = await tx.query<Record<string, unknown>>(query, values);
    rows = r.rows; changed = r.affectedRows ?? 0;
    await tx.rollback();
  });
  return { rows, changed };
}

describe("an invoice matches a manual calculation", () => {
  test("November of all five shops", async () => {
    const list = await prepared(), net = (shop: string) => of(list, shop)?.sum.net;
    expect(net(ROMA)).toBe(5900); // a whole month
    expect(net(PANONIKA)).toBe(1400); // free until the 15th: 9,00 × 15/30 + 19,00 × 15/30 = 4,50 + 9,50
    expect(net(HAN)).toBe(1933); // from the 11th, 20 days: 9,00 × 20/30 + 20,00 × 20/30 = 6,00 + 13,33
    expect(net(NANE)).toBe(2140); // 17,00 + 12,00 × 11/30 = 17,00 + 4,40
    expect(net(PARK)).toBeUndefined(); // free, so there is no invoice
    expect(of(list, ROMA)).toMatchObject({ status: "draft", no: "", sum: { rate: 0, vat: 0, total: 5900 } });
  });
  test("with VAT, a line by hand and a discount: 59,00 + 25,00 − 10,00 = 74,00, VAT 12,58, total 86,58", async () => {
    await bill.switchVat(admin(), { on: true });
    const { id } = of(await prepared(), ROMA);
    await inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id, lineText: "Štampa QR kartica", amount: "25" }));
    await inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id, lineText: "Popust", amount: "-10" }));
    await inv.sendInvoice(admin(), { id });
    expect((await inv.readInvoice(owner(), id))!.sum).toEqual({ net: 7400, rate: 17, vat: 1258, total: 8658 });
  });
  test("the running month is only an estimate", async () => {
    await expect(inv.prepareInvoices(admin(), { month: DEC })).rejects.toEqual(refused("inv.nothing"));
    const month = await inv.readMonth(admin(), DEC);
    expect([month.live, month.list, month.estimate.map((e) => [e.name, e.sum.net])]).toEqual([true, [], [["Pizzeria Roma", 5900], ["Kod Nane", 2900], ["Soni Han", 2900], ["Panonika", 2800], ["Bistro Park", 0]].map(([name, n]) => [expect.stringContaining(String(name).split(" ").at(-1)!), n])]);
  });
});

describe("sending and paying", () => {
  test("nobody gets two invoices for a month", async () => {
    expect(await prepared()).toHaveLength(4);
    await expect(inv.prepareInvoices(admin(), { month: NOV })).rejects.toEqual(refused("inv.nothing"));
    await expect(db.query("insert into invoices (branch_id, month, lines) values ($1, $2, '[]')", [ROMA, NOV])).rejects.toThrow(/duplicate key/);
  });
  test("numbers follow each other without a gap, also after a deleted draft", async () => {
    const list = await prepared(), numbers = async () => (await inv.readMonth(admin(), NOV)).list.map((i) => i.no).sort();
    await inv.sendInvoice(admin(), { id: of(list, NANE).id });
    expect(await inv.deleteInvoice(admin(), { id: of(list, HAN).id })).toBe("/invoices");
    await inv.sendInvoices(admin(), { month: NOV });
    expect(await numbers()).toEqual(["001/2026", "002/2026", "003/2026"]);
    await prepared();
    await inv.sendInvoices(admin(), { month: NOV });
    expect(await numbers()).toEqual(["001/2026", "002/2026", "003/2026", "004/2026"]);
    await expect(inv.sendInvoices(admin(), { month: NOV })).rejects.toEqual(refused("inv.nothing"));
  });
  test("a sent invoice stays as it was", async () => {
    await company();
    const { id } = of(await prepared(), ROMA);
    await inv.sendInvoice(admin(), { id });
    const before = await inv.readInvoice(admin(), id);
    expect(before).toMatchObject({ no: "001/2026", sent: "2026-12-22", due: "2027-01-06", seller: { name: "Klopa d.o.o." }, buyer: { name: "Test Roma d.o.o." } });
    await company({ name: "Nova firma" });
    await bill.switchVat(admin(), { on: true });
    await db.exec(`update packages set name_bs = 'Drugo', price = 1 where id = 'sales'; update branches set name = 'Novo ime' where id = '${ROMA}'`);
    const after = await inv.readInvoice(admin(), id);
    expect([after!.seller, after!.buyer, after!.lines, after!.sum]).toEqual([before!.seller, before!.buyer, before!.lines, before!.sum]);
    for (const work of [inv.addInvoiceLine(admin(), { id, lineText: "Xx", amount: 100 }), inv.removeInvoiceLine(admin(), { id, n: 0, was: "" })]) await expect(work).rejects.toEqual(refused("inv.sentAlready"));
    await expect(inv.deleteInvoice(admin(), { id })).rejects.toBeInstanceOf(NotAllowed);
    // Also not with a direct command in the database.
    for (const change of ["total = 1", "lines = '[]'", "number = 9", "status = 'draft'", "due_on = '2030-01-01'"]) await expect(db.query(`update invoices set ${change} where id = $1`, [id])).rejects.toThrow();
    await expect(db.query("delete from invoices where id = $1", [id])).rejects.toThrow();
  });
  test("late after the due date, then paid and back", async () => {
    const { id } = of(await prepared(), ROMA), shown = async () => (await inv.readInvoice(owner(), id))!.shown;
    await inv.sendInvoice(admin(), { id });
    vi.setSystemTime(new Date("2027-01-06T12:00:00Z"));
    expect(await shown()).toBe("sent");
    vi.setSystemTime(new Date("2027-01-07T12:00:00Z"));
    expect([await shown(), (await inv.readOpen(admin())).open.map((i) => i.no)]).toEqual(["overdue", ["001/2026"]]);
    await inv.setInvoicePaid(admin(), { id, paid: true });
    expect(await inv.readInvoice(owner(), id)).toMatchObject({ shown: "paid", paid: "2027-01-07" });
    await expect(inv.setInvoicePaid(admin(), { id, paid: true })).rejects.toBeInstanceOf(NotAllowed);
    await inv.setInvoicePaid(admin(), { id, paid: false });
    expect(await shown()).toBe("overdue");
  });
  test("a discount cannot make an invoice negative", async () => {
    const { id } = of(await prepared(), PANONIKA); // 14,00
    await expect(inv.addInvoiceLine(admin(), { id, lineText: "Popust", amount: -1401 })).rejects.toEqual(refused("error.negative"));
    await inv.addInvoiceLine(admin(), { id, lineText: "Popust", amount: -1400 });
    await expect(inv.removeInvoiceLine(admin(), { id, n: 0, was: "Popust" })).rejects.toBeInstanceOf(NotAllowed); // a line of the subscription
    await inv.removeInvoiceLine(admin(), { id, n: 2, was: "Popust" });
    expect((await inv.readInvoice(admin(), id))!.sum.net).toBe(1400);
  });
  test("the owner sees it in the portal and in the notifications, but no drafts", async () => {
    const { id } = of(await prepared(), ROMA);
    expect([await inv.shopInvoices(owner(), ROMA), await inv.readInvoice(owner(), id)]).toEqual([[], null]);
    await inv.sendInvoice(admin(), { id });
    await db.exec("alter table invoices disable trigger user; update invoices set sent_at = now() where status = 'sent'"); // PostgreSQL has the real clock
    expect((await inv.shopInvoices(owner(), ROMA)).map((i) => i.no)).toEqual(["001/2026"]);
    expect(await inv.readInvoice(owner(), id, PANONIKA)).toBeNull();
    expect((await readShopNews(owner(), ROMA)).find((n) => n.kind === "invoice")).toMatchObject({ no: "001/2026", total: 5900, page: `billing/${id}` });
    expect((await readShopNews(me["roma.konobar"], ROMA)).filter((n) => n.kind === "invoice")).toEqual([]);
  });
});

describe("one invoice for a company", () => {
  // Roma and Panonika belong to the same company, Soni Han and the others to somebody else.
  const JIB = "4200000000009", firmOf = async (shop: string) => (await db.query<{ id: string }>("select business_id as id from branches where id = $1", [shop])).rows[0].id;
  const together = async (change: object = {}, shop = ROMA) => inv.saveCompanyBilling(admin(), form.companyBilling.parse({ business: await firmOf(shop), together: "on", firm: "Zajedno d.o.o.", bill_address: "Test 5, Tuzla", jib: JIB, vat_no: "", email: "racun@example.com", ...change }));
  const shared = (list: Awaited<ReturnType<typeof prepared>>) => list.find((i) => i.together)!;
  const visible = async () => { await db.exec("alter table invoices disable trigger user; update invoices set sent_at = now() where status = 'sent'; alter table invoices enable trigger user"); }; // PostgreSQL has the real clock

  test("adds up its shops: 59,00 + 14,00 = 73,00. The other companies keep their own invoices", async () => {
    await together();
    expect((await inv.readMonth(admin(), NOV)).waiting).toHaveLength(3);
    const list = await prepared(), one = shared(list), parts = byShop(one.lines, one.together!);
    expect([list.length, one.branch, one.together!.map((s) => s.id).sort()]).toEqual([3, null, [ROMA, PANONIKA]]);
    expect(Object.fromEntries(parts.shops.map((p) => [p.shop.id, p.net]))).toEqual({ [ROMA]: 5900, [PANONIKA]: 1400 });
    expect([parts.whole.rows, one.sum.net]).toEqual([[], 7300]);
    expect(one).toMatchObject({ missing: false, buyer: { name: "Zajedno d.o.o.", address: "Test 5, Tuzla", jib: JIB, email: "racun@example.com" } });
    expect(list.filter((i) => !i.together).map((i) => i.sum.net).sort()).toEqual([1933, 2140]);
  });
  test("with VAT, a discount for one shop and one for all: 59 + (14 − 4) − 9 = 60,00, VAT 10,20, total 70,20", async () => {
    await together();
    await bill.switchVat(admin(), { on: true });
    const { id } = shared(await prepared()), add = (lineText: string, amount: string, lineShop = "") => inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id, lineText, amount, lineShop }));
    await add("Popust", "-4", PANONIKA);
    await add("Popust za firmu", "-9");
    await expect(add("Popust", "-10,01", PANONIKA)).rejects.toEqual(refused("error.negative")); // more than this shop costs
    await expect(add("Popust", "-61")).rejects.toEqual(refused("error.negative"));
    await expect(add("Tuđi objekat", "5", HAN)).rejects.toBeInstanceOf(NotAllowed);
    await inv.sendInvoice(admin(), { id });
    const i = (await inv.readInvoice(owner(), id))!, parts = byShop(i.lines, i.together!);
    expect(i.sum).toEqual({ net: 6000, rate: 17, vat: 1020, total: 7020 });
    expect([parts.shops.reduce((n, p) => n + p.net, 0), parts.whole.net, shareOf(i, PANONIKA)]).toEqual([6900, -900, 1170]);
  });
  test("has one number in the same row as all other invoices", async () => {
    await together();
    await prepared();
    await inv.sendInvoices(admin(), { month: NOV });
    const list = (await inv.readMonth(admin(), NOV)).list;
    expect(list.map((i) => i.no).sort()).toEqual(["001/2026", "002/2026", "003/2026"]);
    expect(shared(list).no).not.toBe("");
  });
  test("invoices that were already sent stay, and only the other shops go together", async () => {
    const old = of(await prepared(), ROMA);
    await inv.sendInvoice(admin(), { id: old.id });
    await inv.deleteInvoice(admin(), { id: of((await inv.readMonth(admin(), NOV)).list, PANONIKA).id });
    const before = (await db.query("select * from invoices where id = $1", [old.id])).rows;
    await together();
    const one = shared(await prepared());
    expect([one.together!.map((s) => s.id), one.sum.net]).toEqual([[PANONIKA], 1400]);
    expect((await db.query("select * from invoices where id = $1", [old.id])).rows).toEqual(before);
    await expect(inv.prepareInvoices(admin(), { month: NOV })).rejects.toEqual(refused("inv.nothing"));
  });
  test("no shop is billed twice for a month, also not by a direct command", async () => {
    await together();
    const { id } = shared(await prepared());
    await expect(inv.prepareInvoices(admin(), { month: NOV })).rejects.toEqual(refused("inv.nothing"));
    const other = (await db.query<{ id: string }>("insert into invoices (branch_id, month, lines) values ($1, $2, '[]') returning id", [ROMA, NOV])).rows[0].id;
    await expect(db.query("insert into invoice_shops (branch_id, month, invoice_id) values ($1, $2, $3)", [ROMA, NOV, other])).rejects.toThrow(/duplicate key/);
    await expect(db.query("insert into invoices (branch_id, business_id, month, lines) values ($1, $2, $3, '[]')", [ROMA, await firmOf(ROMA), DEC])).rejects.toThrow(/invoices_one_buyer/);
    await inv.deleteInvoice(admin(), { id: other });
    // After deleting the draft, its shops wait for an invoice again.
    await inv.deleteInvoice(admin(), { id });
    await together({ together: undefined });
    expect((await prepared()).filter((i) => [ROMA, PANONIKA].includes(i.branch!)).map((i) => i.sum.net).sort()).toEqual([1400, 5900]);
  });
  test("a sent one stays as it was, also when a shop goes to another company", async () => {
    await together();
    const { id } = shared(await prepared());
    await inv.sendInvoice(admin(), { id });
    const before = await inv.readInvoice(admin(), id);
    await together({ firm: "Nova firma", jib: "4200000000001" });
    await db.exec(`update branches set name = 'Novo ime' where id = '${ROMA}'`);
    expect(await inv.readInvoice(admin(), id)).toEqual(before);
    for (const change of ["shops = '[]'", "business_id = null", "total = 1"]) await expect(db.query(`update invoices set ${change} where id = $1`, [id])).rejects.toThrow();
    // The new company gets the next invoices of the shop. The old invoice stays with the company that got it.
    await db.exec("alter table memberships disable trigger all; alter table branches disable trigger all; set session_replication_role = replica");
    await db.query("update branches set business_id = $1 where id = $2", [await firmOf(HAN), PANONIKA]);
    await db.exec("set session_replication_role = origin; alter table branches enable trigger all; alter table memberships enable trigger all");
    expect((await inv.readInvoice(admin(), id))!.together!.map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    expect(await inv.readInvoice(me["sonihan.vlasnik"], id)).toBeNull();
    expect(await inv.readInvoice(owner(), id)).not.toBeNull();
  });
  test("only the owner of this company sees it, in each shop and in the notifications, but no drafts", async () => {
    await together();
    const { id } = shared(await prepared()), mine = async (who: string) => (await inv.sharedInvoices(me[who])).map((i) => i.id);
    expect([await mine("roma.vlasnik"), await inv.shopInvoices(owner(), ROMA), (await as("roma.vlasnik", "select * from invoice_shops")).rows]).toEqual([[], [], []]);
    await inv.sendInvoice(admin(), { id });
    await visible();
    expect(await mine("roma.vlasnik")).toEqual([id]);
    for (const shop of [ROMA, PANONIKA]) {
      expect((await inv.shopInvoices(owner(), shop)).map((i) => i.id)).toEqual([id]);
      expect((await inv.readInvoice(owner(), id, shop))!.sum.net).toBe(7300);
      expect((await readShopNews(owner(), shop)).find((n) => n.kind === "invoice")).toMatchObject({ total: 7300, page: `billing/${id}` });
    }
    for (const who of ["sonihan.vlasnik", "roma.menadzer", "roma.konobar"]) {
      expect([who, await mine(who), await inv.readInvoice(me[who], id), await inv.shopInvoices(me[who], ROMA)]).toEqual([who, [], null, []]);
      expect((await as(who, "select * from invoice_shops")).rows).toEqual([]);
    }
    await expect(as("visitor", "select * from invoice_shops")).rejects.toThrow(/permission denied/);
  });
  test("only Admin sees and changes the company on it, and nobody joins a shop to a foreign invoice", async () => {
    await together();
    const firm = await firmOf(ROMA), { id } = shared(await prepared());
    await expect(inv.saveCompanyBilling(owner(), form.companyBilling.parse({ business: firm, firm: "Xx", bill_address: "", jib: "", vat_no: "", email: "" }))).rejects.toBeInstanceOf(NotAllowed);
    expect((await as("roma.vlasnik", "select * from business_billing")).rows).toEqual([]);
    expect((await as("roma.vlasnik", "update business_billing set jib = ''")).changed).toBe(0);
    await expect(as("roma.vlasnik", "insert into invoice_shops (branch_id, month, invoice_id) values ($1, $2, $3)", [ROMA, DEC, id])).rejects.toThrow(/row-level security/);
    await expect(as("klopa.admin", "delete from invoice_shops")).rejects.toThrow(/permission denied/);
    await expect(as("visitor", "select * from business_billing")).rejects.toThrow(/permission denied/);
    await db.query("delete from invoice_shops where branch_id = $1", [HAN]);
    await expect(as("klopa.admin", "insert into invoice_shops (branch_id, month, invoice_id) values ($1, $2, $3)", [HAN, NOV, id])).rejects.toThrow(/row-level security/);
  });
  test("the cost by shop and by service add up to the invoice, and the package says what is in it", async () => {
    await together();
    const { id } = shared(await prepared());
    await inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id, lineText: "Popust", amount: "-3", lineShop: "" }));
    await inv.sendInvoice(admin(), { id });
    const i = (await inv.readInvoice(owner(), id))!, services = byService(i.lines), parts = byShop(i.lines, i.together!);
    expect(services.reduce((n, s) => n + s.net, 0)).toBe(i.sum.net);
    expect(parts.shops.reduce((n, s) => n + s.net, 0) + parts.whole.net).toBe(i.sum.net);
    expect(Object.fromEntries(services.map((s) => [s.key, s.net]))).toMatchObject({ "package:sales": 5900, manual: -300 });
    const pack = i.lines.find((l) => l.kind === "package")!;
    expect("inside" in pack && pack.inside).toEqual(expect.arrayContaining(["menu", "orders"]));
    // A later change of the package does not change what was sent.
    await db.exec("update packages set services = '{menu}' where id = 'sales'");
    expect((await inv.readInvoice(owner(), id))!.lines).toEqual(i.lines);
  });
  test("one service in two shops is one amount", () => {
    const line = (shop: string, amount: number) => ({ kind: "service" as const, ref: "menu", name_bs: "", name_en: "", price: 900, from: "2026-11-01", until: "2026-11-30", days: 30, paid: 30, of: 30, amount, shop });
    expect(byService([line(ROMA, 900), line(PANONIKA, 450)]).map((s) => [s.key, s.net])).toEqual([["service:menu", 1350]]);
  });
  test("the page of invoices lists only companies with several shops, and says whether it is on", async () => {
    const firm = await firmOf(ROMA), off = await inv.readSharing(admin());
    expect(off.map((f) => [f.id, f.together, f.shops.length])).toEqual([[firm, false, 2]]);
    await together();
    expect((await inv.readSharing(admin()))[0].together).toBe(true);
  });
  test("the estimate of a company has only its own shops", async () => {
    const e = await inv.companyMonth(admin(), await firmOf(ROMA)), month = await inv.readMonth(admin(), DEC);
    expect(e.shops.map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    expect(e.sum.net).toBe(month.estimate.filter((x) => [ROMA, PANONIKA].includes(x.id)).reduce((n, x) => n + x.sum.net, 0));
  });
  test("the overview of a month is always there: before, with separate sent invoices, and with a shared one", async () => {
    const firm = await firmOf(ROMA), read = () => inv.companyMonth(admin(), firm, NOV), ofShop = (m: Awaited<ReturnType<typeof read>>) => Object.fromEntries(byShop(m.lines, m.shops).shops.map((p) => [p.shop.id, p.net]));
    const before = await read();
    expect([before.sum.net, before.invoices.length, before.open.length]).toEqual([7300, 0, 2]);
    // Separate invoices, one of them with a discount and sent. A later price does not change what was sent.
    const list = await prepared(), roma = of(list, ROMA);
    await inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id: roma.id, lineText: "Popust", amount: "-9" }));
    await inv.sendInvoice(admin(), { id: roma.id });
    await db.exec(`update subscription_lines set price = 9900 where branch_id = '${ROMA}'`);
    const separate = await read();
    expect([separate.sum.net, ofShop(separate), separate.open]).toEqual([6400, { [ROMA]: 5000, [PANONIKA]: 1400 }, []]);
    expect(separate.invoices.map((i) => i.status).sort()).toEqual(["draft", "sent"]);
    // Without its draft the other shop is calculated again.
    await inv.deleteInvoice(admin(), { id: of(list, PANONIKA).id });
    const half = await read();
    expect([half.sum.net, half.open.length]).toEqual([6400, 1]);
    await together();
    await prepared();
    expect((await read()).sum.net).toBe(6400);
    expect((await read()).buyer).toMatchObject({ name: "Zajedno d.o.o.", jib: JIB });
  });
  test("the overview has the same total as a shared invoice with VAT and a discount for all, and asks for no foreign month", async () => {
    await together();
    await bill.switchVat(admin(), { on: true });
    const { id } = shared(await prepared());
    await inv.addInvoiceLine(admin(), form.invoiceLine.parse({ id, lineText: "Popust", amount: "-3", lineShop: "" }));
    await inv.sendInvoice(admin(), { id });
    const m = await inv.companyMonth(admin(), await firmOf(ROMA), NOV), parts = byShop(m.lines, m.shops);
    expect(m.sum).toEqual((await inv.readInvoice(admin(), id))!.sum);
    expect([parts.whole.net, m.invoices.map((i) => i.id)]).toEqual([-300, [id]]);
    expect((await inv.companyMonth(admin(), await firmOf(ROMA), "1999-01")).month).toBe(DEC);
    expect((await inv.companyMonth(admin(), await firmOf(HAN), NOV)).shops.map((s) => s.id)).toEqual([HAN]);
  });
  test("a new name of the company is on drafts, but not on sent invoices or where another name was written", async () => {
    const firm = await firmOf(ROMA), old = (await db.query<{ name: string }>("select name from businesses where id = $1", [firm])).rows[0].name, buyer = async (id: string) => (await inv.readInvoice(admin(), id))!.buyer.name;
    await together({ firm: old });
    await db.query("insert into shop_crm (branch_id, company) values ($1, 'Drugi naziv') on conflict (branch_id) do update set company = 'Drugi naziv'", [PANONIKA]);
    const { id } = shared(await prepared());
    await renameCompany(admin(), { business: firm, name: "Novi naziv d.o.o." });
    expect(await buyer(id)).toBe("Novi naziv d.o.o.");
    expect((await db.query("select company from shop_crm where branch_id = $1", [PANONIKA])).rows).toEqual([{ company: "Drugi naziv" }]);
    await inv.sendInvoice(admin(), { id });
    await renameCompany(admin(), { business: firm, name: "Treći naziv" });
    expect(await buyer(id)).toBe("Novi naziv d.o.o.");
    expect((await db.query("select details->>'about' as about from audit_log where action = 'company_renamed'")).rows).toContainEqual({ about: `${old} → Novi naziv d.o.o.` });
  });
  test("the owner gets another name and keeps the account. Only Admin changes names, and only of an owner of this company", async () => {
    const business = await firmOf(ROMA), user = owner(), name = async (id: string) => (await db.query<{ name: string; username: string }>("select name, username from users where id = $1", [id])).rows[0];
    await renameOwner(admin(), { business, user, name: "Nova Osoba" });
    expect(await name(user)).toEqual({ name: "Nova Osoba", username: "roma.vlasnik" });
    for (const who of ["roma.vlasnik", "roma.menadzer", "sonihan.vlasnik"]) {
      await expect(renameOwner(me[who], { business, user, name: "Neko Drugi" })).rejects.toBeInstanceOf(NotAllowed);
      await expect(renameCompany(me[who], { business, name: "Neko Drugi" })).rejects.toBeInstanceOf(NotAllowed);
    }
    for (const other of ["roma.menadzer", "sonihan.vlasnik", "klopa.admin"]) await expect(renameOwner(admin(), { business, user: me[other], name: "Neko Drugi" })).rejects.toBeInstanceOf(NotAllowed);
    expect((await name(user)).name).toBe("Nova Osoba");
    expect((await as("roma.vlasnik", "update businesses set name = 'Xx'")).changed).toBe(0);
    await expect(as("klopa.admin", "update businesses set created_at = now()")).rejects.toThrow(/permission denied/);
    expect([form.companyName.safeParse({ business, name: " a " }).success, form.ownerName.safeParse({ business, user, name: "" }).success]).toEqual([false, false]);
  });
  test("cannot be switched on without a name and JIB, and first offers what the shops have in common", async () => {
    const wish = { business: await firmOf(ROMA), together: "on", firm: "Zajedno", bill_address: "", jib: JIB, vat_no: "", email: "" };
    expect([wish, { ...wish, firm: "" }, { ...wish, jib: "" }, { ...wish, jib: "", together: undefined }].map((x) => form.companyBilling.safeParse(x).success)).toEqual([true, false, false, true]);
    await db.exec("delete from shop_crm");
    await db.query("insert into shop_crm (branch_id, company, jib, email) values ($1, 'Ista firma', $3, 'a@example.com'), ($2, 'Ista firma', $3, 'b@example.com')", [ROMA, PANONIKA, JIB]);
    expect(await inv.readCompanyBilling(admin(), wish.business)).toMatchObject({ together: false, company: "Ista firma", jib: JIB, email: "" });
  });
  test("late, paid and back, once for all shops, and written in the activity of the company", async () => {
    await together();
    const { id } = shared(await prepared());
    await inv.sendInvoice(admin(), { id });
    vi.setSystemTime(new Date("2027-01-07T12:00:00Z"));
    expect((await inv.readOpen(admin())).open.map((i) => [i.shown, shareOf(i, ROMA), shareOf(i, PANONIKA)])).toEqual([["overdue", 5900, 1400]]);
    await inv.setInvoicePaid(admin(), { id, paid: true });
    expect((await inv.shopInvoices(owner(), PANONIKA))[0]).toMatchObject({ shown: "paid", paid: "2027-01-07" });
    const log = (await db.query<{ action: string; branch_id: string | null }>("select action, branch_id from audit_log where business_id = $1 and action like 'invoice%' order by id", [await firmOf(ROMA)])).rows;
    expect(log.map((l) => l.action).sort()).toEqual(["invoice_paid", "invoice_sent", "invoices_together"]);
    expect(log.every((l) => l.branch_id === null)).toBe(true);
  });
});

describe("the subscription", () => {
  test("another package: the new one from today, the old one until the end of the month", async () => {
    await bill.savePlan(admin(), { branch: NANE, pack: "sales", extras: [] });
    expect(await short(NANE)).toEqual(["reservations 2026-11-20–2027-01-01 1200", "sales 2026-12-22 5900", "start 2026-10-05–2027-01-01 1700"]);
    await expect(bill.savePlan(admin(), { branch: NANE, pack: "sales", extras: [] })).rejects.toEqual(refused("sub.noChange"));
  });
  test("a service that guests use cannot be taken away", async () => {
    await expect(bill.savePlan(admin(), { branch: ROMA, pack: "start", extras: [] })).rejects.toEqual(refused("sub.inUse"));
  });
  test("an agreed price counts from this month", async () => {
    const line = (await plan(ROMA)).lines[0].id;
    await bill.savePrices(admin(), { branch: ROMA, prices: { [line]: 5000 } });
    expect(await short(ROMA)).toEqual(["sales 2026-10-01–2026-12-01 5900", "sales 2026-12-01 5000"]);
    expect(of(await prepared(), ROMA).sum.net).toBe(5900);
    await expect(bill.savePrices(admin(), { branch: ROMA, prices: { [line]: 1 } })).rejects.toEqual(refused("setup.stale"));
  });
  test("the owner asks, Admin approves or declines", async () => {
    const ask = (kind: string, ref: string) => bill.askPlan(owner(), form.planAsk.parse({ branch: ROMA, kind, ref }));
    await ask("package", "all"); await ask("package", "all");
    for (const [kind, ref] of [["package", "sales"], ["package", "none"], ["on", "languages"], ["on", "orders"], ["off", "languages"], ["function", "daily"]]) await expect(ask(kind, ref)).rejects.toBeInstanceOf(NotAllowed);
    const { waiting } = await bill.readBilling(admin(), ROMA);
    expect(waiting).toHaveLength(1);
    expect((await readNews(admin())).filter((n) => n.title === "feed.planAsk")).toHaveLength(1);
    expect(packageOf((await plan(ROMA)).lines)).toBe("sales");
    await expect(bill.answerPlan(owner(), { branch: ROMA, id: waiting[0].id, yes: true, reason_text: "" })).rejects.toBeInstanceOf(NotAllowed);
    await bill.answerPlan(admin(), { branch: ROMA, id: waiting[0].id, yes: true, reason_text: "" });
    expect(packageOf((await plan(ROMA)).lines)).toBe("all");
    await expect(bill.answerPlan(admin(), { branch: ROMA, id: waiting[0].id, yes: false, reason_text: "Test razlog" })).rejects.toBeInstanceOf(NotAllowed);
    await ask("package", "start");
    const next = (await bill.readBilling(admin(), ROMA)).waiting[0];
    await expect(bill.answerPlan(admin(), { branch: ROMA, id: next.id, yes: true, reason_text: "" })).rejects.toEqual(refused("sub.inUse"));
    await bill.answerPlan(admin(), { branch: ROMA, id: next.id, yes: false, reason_text: "Test razlog" });
    expect([packageOf((await plan(ROMA)).lines), (await bill.readBilling(admin(), ROMA)).waiting]).toEqual(["all", []]);
  });
  test("published services change the price", async () => {
    const now = await shops.readServices(admin(), HAN), publish = (services: string[], pack: string, state: string) => shops.publishServices(admin(), servicesPublished.parse({ branch: HAN, services, listed: "on", agreed: "on", state, package: pack }));
    await publish(["menu", "pickup", "delivery", "reservations"], "", now.state);
    expect(await short(HAN)).toEqual(["menu 2026-11-11 900", "orders 2026-11-11 2000", "reservations 2026-12-22 1200"]); // the agreed price stays
    await expect(publish(["menu"], "", now.state)).rejects.toEqual(refused("setup.stale"));
    await publish(["menu", "pickup"], "sales", (await shops.readServices(admin(), HAN)).state);
    expect(await short(HAN)).toEqual(["menu 2026-11-11–2026-12-22 900", "orders 2026-11-11–2026-12-22 2000", "sales 2026-12-22 5900"]);
    await publish(["reservations"], "sales", (await shops.readServices(admin(), HAN)).state);
    expect(openLines((await plan(HAN)).lines).map((l) => l.ref)).toEqual(["reservations"]);
  });
  test("the owner asks for services with a package, a manager without", async () => {
    const ask = (who: string, pack?: string) => shops.askServices(who, servicesRequest.parse({ branch: ROMA, services: ["menu", "pickup"], listed: "on", ...(pack === undefined ? {} : { package: pack }) }));
    await ask(owner(), "all");
    expect((await shops.readServices(admin(), ROMA)).request?.package).toBe("all");
    await ask(me["roma.menadzer"], "start");
    expect((await shops.readServices(admin(), ROMA)).request?.package).toBeNull();
  });
  test("free months begin with the approval, and a suspended shop pays until the end of the month", async () => {
    const status = (s: "active" | "suspended") => manage.setStatus(admin(), { branch: NANE, status: s, listed: true } as Parameters<typeof manage.setStatus>[1]);
    await db.exec(`delete from shop_billing where branch_id = '${NANE}'; update branches set status = 'pending' where id = '${NANE}'`);
    expect(of(await prepared(), NANE)).toBeUndefined();
    await status("active");
    expect((await plan(NANE)).freeUntil).toBe("2027-03-22");
    expect(await short(NANE)).toEqual(["reservations 2026-12-22 1200", "start 2026-12-22 1700"]);
    await status("suspended");
    expect(await short(NANE)).toEqual(["reservations 2026-12-22–2027-01-01 1200", "start 2026-12-22–2027-01-01 1700"]);
    await expect(bill.savePlan(admin(), { branch: NANE, pack: "all", extras: [] })).rejects.toEqual(refused("sub.suspended"));
    await status("active");
    expect(await short(NANE)).toEqual(["reservations 2026-12-22 1200", "start 2026-12-22 1700"]);
    expect((await plan(NANE)).freeUntil).toBe("2027-03-22");
  });
  test("new prices are for new subscriptions, and a used service stays in its package", async () => {
    const list = (inside: string[], price = "79") => form.priceList.parse({ ids: "start,sales,all", free_months: "0", inside, "start-name": "Start", "start-name_en": "", "start-price": "17", "sales-name": "Prodaja", "sales-name_en": "Sales", "sales-price": price, "all-name": "Sve", "all-name_en": "", "all-price": "99", ...Object.fromEntries(PAID_SERVICES.map((s) => [`svc-${s}`, "10"])) });
    const sales = ["languages", "orders", "tables", "reservations"].map((s) => `sales:${s}`);
    await expect(bill.savePriceList(admin(), list(sales.slice(0, 1)))).rejects.toEqual(refused("plans.inUse"));
    expect((await bill.readBilling(admin(), ROMA)).prices.packages[1].price).toBe(5900);
    await bill.savePriceList(admin(), list(sales));
    expect([monthly((await plan(ROMA)).lines), (await bill.readBilling(admin(), ROMA)).prices.packages[1].price, (await applicationChoices()).from, (await applicationChoices()).months]).toEqual([5900, 7900, 1700, 0]);
  });
});

describe("what is paid works, and what is off does not", () => {
  const has = async (who: string, name: string, shop = ROMA) => (await as(who, "select private.has_function($1, $2) as ok", [shop, name])).rows[0].ok;
  test("the daily offer and languages for guests", async () => {
    await db.exec(`update branches set languages = '{de}' where id in ('${ROMA}', '${PANONIKA}'); update dishes set weekdays = '{0,1,2,3,4,5,6}', category_id = null, old_price = null where id = '00000000-0000-4000-8000-000000003001'`);
    const daily = async () => (await as("visitor", "select id from dishes where branch_id = $1 and weekdays is not null", [ROMA])).rows.length;
    expect(await daily()).toBeGreaterThan(0);
    expect([(await getPublicShop("pizzeria-roma"))!.languages, await has("visitor", "daily"), await has("visitor", "languages", PANONIKA)]).toEqual([["de"], true, false]);
    for (const name of ["daily", "languages", "cash"] as const) await bill.switchFunction(admin(), { branch: ROMA, name, on: false });
    expect([(await getPublicShop("pizzeria-roma"))!.languages, await has("visitor", "daily"), await has("roma.vlasnik", "cash")]).toEqual([[], false, false]);
    expect(await daily()).toBe(0);
    const [frame] = await shopFrames(owner(), [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["menu", "pickup"], role: "owner" }]);
    expect([frame.daily, frame.languages, frame.cash]).toEqual([false, false, false]);
    await expect(switchLanguage(owner(), { branch: ROMA, lang: "tr", on: true })).rejects.toEqual(refused("mod.needPaid"));
    await expect(bill.switchFunction(owner(), { branch: ROMA, name: "daily", on: true })).rejects.toBeInstanceOf(NotAllowed);
    await expect(bill.switchFunction(admin(), { branch: PANONIKA, name: "languages", on: true })).rejects.toEqual(refused("mod.needPaid"));
    // The owner can ask for what is paid but off.
    await bill.askPlan(owner(), { branch: ROMA, kind: "function", ref: "languages" });
    await bill.answerPlan(admin(), { branch: ROMA, id: (await bill.readBilling(admin(), ROMA)).waiting[0].id, yes: true, reason_text: "" });
    expect(await has("visitor", "languages")).toBe(true);
  });
  test("a subscription that is over does not work any more", async () => {
    await db.exec(`update subscription_lines set to_day = '2026-10-02' where branch_id = '${ROMA}'`);
    expect([await has("visitor", "daily"), await has("visitor", "cash")]).toEqual([false, true]);
  });
});

describe("who may see and change what", () => {
  test("a visitor sees only packages and the number of free months", async () => {
    expect((await as("visitor", "select id from packages")).rows).toHaveLength(3);
    expect((await as("visitor", "select free_months from billing_settings")).rows).toHaveLength(1);
    for (const query of ["select account from billing_settings", ...["service_prices", "subscription_lines", "shop_billing", "plan_requests", "invoices"].map((t) => `select * from ${t}`)]) await expect(as("visitor", query)).rejects.toThrow(/permission denied/);
  });
  test("only the owner of the shop reads its subscription, and the staff nothing about money", async () => {
    await prepared();
    await inv.sendInvoices(admin(), { month: NOV });
    for (const table of ["subscription_lines", "shop_billing", "invoices"]) {
      const seen = async (who: string) => new Set((await as(who, `select branch_id from ${table}`)).rows.map((r) => r.branch_id));
      expect(await seen("roma.vlasnik")).toEqual(new Set([ROMA, PANONIKA])); // both shops belong to one business
      expect((await seen("sonihan.vlasnik")).has(ROMA)).toBe(false);
      for (const who of ["roma.menadzer", "roma.konobar", "roma.kuhinja"]) expect(await seen(who)).toEqual(new Set());
      expect((await seen("klopa.admin")).size).toBeGreaterThan(2);
    }
  });
  test("only Admin changes it", async () => {
    await prepared();
    for (const who of ["roma.vlasnik", "roma.konobar", "panonika.tablet"]) {
      for (const change of ["packages set price = 1", "service_prices set price = 1", "billing_settings set free_months = 9", "subscription_lines set price = 1", "shop_billing set free_until = '2030-01-01'", "invoices set lines = '[]'"]) expect((await as(who, `update ${change}`)).changed).toBe(0);
      await expect(as(who, "insert into subscription_lines (branch_id, service, price, from_day) values ($1, 'languages', 0, '2026-12-01')", [ROMA])).rejects.toThrow(/row-level security/);
      await expect(as(who, "insert into invoices (branch_id, month, lines) values ($1, '2026-12', '[]')", [ROMA])).rejects.toThrow(/row-level security/);
      expect((await as(who, "delete from subscription_lines")).changed).toBe(0);
    }
    for (const work of [bill.savePlan(owner(), { branch: ROMA, pack: "all", extras: [] }), bill.saveFree(owner(), { branch: ROMA, free: "2030-01-01" }), inv.prepareInvoices(owner(), { month: NOV }), bill.switchVat(owner(), { on: true })]) await expect(work).rejects.toBeInstanceOf(NotAllowed);
  });
  test("only the owner asks, only for the own shop, and cannot approve it", async () => {
    const ASK = "insert into plan_requests (branch_id, kind, ref, user_id) values ($1, 'package', 'all', $2)";
    expect((await as("roma.vlasnik", ASK, [ROMA, owner()])).changed).toBe(1);
    for (const [who, shop, user] of [["roma.vlasnik", HAN, "roma.vlasnik"], ["roma.vlasnik", ROMA, "klopa.admin"], ["roma.menadzer", ROMA, "roma.menadzer"], ["klopa.admin", ROMA, "klopa.admin"]]) await expect(as(who, ASK, [shop, me[user]])).rejects.toThrow(/row-level security/);
    await expect(as("roma.vlasnik", "insert into plan_requests (branch_id, kind, ref, user_id, status) values ($1, 'package', 'all', $2, 'approved')", [ROMA, owner()])).rejects.toThrow(/permission denied/);
    await bill.askPlan(owner(), { branch: ROMA, kind: "package", ref: "all" });
    expect((await as("roma.vlasnik", "update plan_requests set status = 'approved', answered_at = now()")).changed).toBe(0);
  });
});
