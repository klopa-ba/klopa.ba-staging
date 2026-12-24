import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { agreePrice, BY_SETUP, changePlan, COMING, extrasOf, firstDay, freeFrom, FUNCTION_NAMES, FUNCTIONS, isFree, isPaid, monthly, monthPlus, neededFor, openLines, packageOf, PAID_SERVICES, paidServices, covers, resumePlan, startPlan, stopPlan, type Bought, type BoughtAd, type FunctionName, type Line, type PaidService, type Prices } from "@/core/billing";
import type { agreedPrices, freePeriod, functionSwitch, klopaCompany, planAnswer, planAsk, planChange, priceList, vatSwitch } from "@/core/billing-input";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { SERVICES } from "@/core/shop";
import { asMember } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { logForShop, type Tx } from "./menu";
import { MOST, peopleOf } from "./request-history";

/* Packages, free months and requests. The rules are in src/core/billing.ts, the invoices in src/server/invoices.ts.
   PostgreSQL shows a subscription only to the owner and Admin, and only Admin changes it. */

export const todayHere = () => localTime(new Date()).day;
const day = (column: string) => sql<string | null>`${sql.ref(column)}::text`;

// ---------- Reading ----------
export async function readPrices(tx: Tx): Promise<Prices> {
  const packages = await tx.selectFrom("packages").select(["id", "name_bs", "name_en", "price", "services"]).orderBy("position").execute();
  const services = await tx.selectFrom("service_prices").select(["service", "price"]).execute();
  return { packages: packages.map((p) => ({ ...p, services: p.services as PaidService[] })), services: Object.fromEntries(services.map((s) => [s.service, s.price])) as Prices["services"] };
}
export const readBillingSettings = (tx: Tx) => tx.selectFrom("billing_settings").select(["name", "address", "jib", "vat_no", "account", "bank", "email", "due_days", "vat_on", "vat_rate", "free_months"]).executeTakeFirstOrThrow();
export type BillingSettings = Awaited<ReturnType<typeof readBillingSettings>>;
export const readKlopa = (me: string) => asMember(me, readBillingSettings);
export const rateOf = (s: BillingSettings) => (s.vat_on ? s.vat_rate : 0);

/** What every shop pays for, or only this one. Shops that this person may not see are missing or empty. */
export async function readPlans(tx: Tx, branch?: string) {
  let shops = tx.selectFrom("branches as b").leftJoin("shop_billing as x", "x.branch_id", "b.id").select(["b.id", "b.slug", "b.name", "b.status", day("x.free_until").as("free"), "x.functions_off as off"]).orderBy("b.name");
  let lines = tx.selectFrom("subscription_lines").select(["id", "branch_id", "package", "service", "price", sql<string>`from_day::text`.as("from"), day("to_day").as("to"), "stopped"]).orderBy("from_day").orderBy("created_at").orderBy("id");
  if (branch) { shops = shops.where("b.id", "=", branch); lines = lines.where("branch_id", "=", branch); }
  let bought = tx.selectFrom("message_purchases").select(["branch_id", "count", "price", sql<string>`(at at time zone 'Europe/Sarajevo')::date::text`.as("day")]).orderBy("at");
  if (branch) bought = bought.where("branch_id", "=", branch);
  let ads = tx.selectFrom("ad_campaigns").select(["branch_id", "kind", "days", "price", sql<string>`(answered_at at time zone 'Europe/Sarajevo')::date::text`.as("day")]).where("status", "=", "approved").orderBy("answered_at");
  if (branch) ads = ads.where("branch_id", "=", branch);
  const all = await lines.execute(), messages = await bought.execute(), places = await ads.execute();
  return (await shops.execute()).map(({ free, off, status, ...s }) => ({
    ...s, status, freeUntil: free, off: (off ?? []) as FunctionName[], bought: messages.filter((m) => m.branch_id === s.id).map(({ day, count, price }): Bought => ({ day, count, price })), ads: places.filter((a) => a.branch_id === s.id).map(({ kind, days, price, day }): BoughtAd => ({ day, place: kind, days, price })),
    lines: all.filter((l) => l.branch_id === s.id).map((l): Line => ({ id: l.id, kind: l.package ? "package" : "service", ref: (l.package ?? l.service)!, price: l.price, from: l.from, to: l.to, stopped: l.stopped }))
      .sort((a, b) => a.from.localeCompare(b.from) || PAID_SERVICES.indexOf(a.ref as PaidService) - PAID_SERVICES.indexOf(b.ref as PaidService)), // a package first, then the menu
  }));
}
export type Plan = Awaited<ReturnType<typeof readPlans>>[number];
const servicesOf = async (tx: Tx, branch: string) => { const own = await tx.selectFrom("branch_services").select("service").where("branch_id", "=", branch).execute(); return SERVICES.filter((s) => own.some((x) => x.service === s)); };

const requests = (tx: Tx) => tx.selectFrom("plan_requests as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.id", "r.branch_id", "r.kind", "r.ref", "r.at", "b.slug", "b.name", "b.logo_text", "b.color"]).where("r.status", "=", "pending").orderBy("r.at");
export type PlanRequest = Awaited<ReturnType<ReturnType<typeof requests>["execute"]>>[number];

/** Requests with their answers, the newest first. Without a shop: of all shops, for Admin. */
export async function planRequests(tx: Tx, branch?: string) {
  const list = await tx.selectFrom("plan_requests").select(["id", "branch_id", "kind", "ref", "at", "status", "user_id", "package_before", "answered_at", "answered_by", "reason"]).$if(Boolean(branch), (q) => q.where("branch_id", "=", branch!)).orderBy(sql`status = 'pending'`, "desc").orderBy("answered_at", "desc").limit(branch ? 100 : MOST).execute();
  const person = await peopleOf(tx, list.flatMap((r) => [r.user_id, r.answered_by]));
  return list.map(({ user_id, answered_by, branch_id, ...r }) => ({ ...r, branch: branch_id, status: r.status as "pending" | "approved" | "rejected", asked: person(user_id), answered: person(answered_by) }));
}
export type PastPlan = Awaited<ReturnType<typeof planRequests>>[number];

/** Everything about the subscription of one shop, for its owner and for Admin. */
export const readBilling = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const [plan] = await readPlans(tx, branch);
    if (!plan) throw new NotAllowed();
    return { today: todayHere(), plan, prices: await readPrices(tx), settings: await readBillingSettings(tx), services: await servicesOf(tx, branch), waiting: await requests(tx).where("r.branch_id", "=", branch).execute(), answered: (await planRequests(tx, branch)).filter((r) => r.status !== "pending") };
  });
export type Billing = Awaited<ReturnType<typeof readBilling>>;

/** What the form for services needs to show a price. Null for people who may not see it. */
export const readOffer = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ ok: boolean }>`select private.pays_for(${branch}) as ok`.execute(tx), [plan] = await readPlans(tx, branch);
    return rows[0]?.ok && plan ? { today: todayHere(), lines: plan.lines, prices: await readPrices(tx) } : null;
  });
export type Offer = Awaited<ReturnType<typeof readOffer>>;

/** Which functions work in this shop. Everybody in the shop may ask, because it says nothing about money. */
export const readFunctions = (me: string, branch: string) =>
  asMember(me, async (tx) => (await sql<Record<FunctionName, boolean>>`select ${sql.join(FUNCTION_NAMES.map((n) => sql`private.has_function(b.id, ${n}) as ${sql.ref(n)}`))} from branches b where b.id = ${branch}`.execute(tx)).rows[0] ?? { daily: false, languages: false, google: false, promotions: false, loyalty: false, reports: false, messages: false, marketing: false, cash: false });

/** Subscriptions of all shops, all requests that wait and the price list. For the lists of Admin. */
export const readAllPlans = (me: string) =>
  asMember(me, async (tx) => ({ today: todayHere(), plans: await readPlans(tx), prices: await readPrices(tx), settings: await readBillingSettings(tx), waiting: await requests(tx).execute() }));

/** The offer on the registration form. */
export const cheapest = (p: Pick<Prices, "packages">) => Math.min(...p.packages.map((x) => x.price));

// ---------- Changing the lines ----------
/** Nobody else changes the subscription of this shop until the end of this step. Only Admin gets through. */
async function lockPlan(tx: Tx, branch: string) {
  const { rows } = await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx);
  if (!rows[0]?.ok || !(await tx.selectFrom("branches").select("id").where("id", "=", branch).forUpdate().executeTakeFirst())) throw new NotAllowed();
  return (await readPlans(tx, branch))[0];
}
/** Saves only what is different. */
export async function saveLines(tx: Tx, branch: string, before: Line[], after: Line[]) {
  for (const old of before) {
    const now = after.find((l) => l.id === old.id);
    if (!now) await tx.deleteFrom("subscription_lines").where("id", "=", old.id).execute();
    else if (now.from !== old.from || now.to !== old.to || now.price !== old.price || now.stopped !== old.stopped)
      await tx.updateTable("subscription_lines").set({ from_day: now.from, to_day: now.to, price: now.price, stopped: now.stopped }).where("id", "=", old.id).execute();
  }
  const added = after.filter((l) => !l.id);
  if (added.length) await tx.insertInto("subscription_lines").values(added.map((l) => ({ branch_id: branch, package: l.kind === "package" ? l.ref : null, service: l.kind === "service" ? l.ref : null, price: l.price, from_day: l.from, to_day: l.to, stopped: l.stopped }))).execute();
}
const perMonth = (before: Line[], after: Line[]) => `${formatMoney(monthly(before))} → ${formatMoney(monthly(after))}`;
export const logPlan = (tx: Tx, me: string, branch: string, before: Line[], after: Line[]) => logForShop(tx, me, branch, "plan_changed", perMonth(before, after));
const text = (lines: Line[]) => openLines(lines).map((l) => `${l.kind}:${l.ref}`).sort().join();

async function moveTo(tx: Tx, me: string, plan: Plan, pack: string, extras: PaidService[]) {
  const prices = await readPrices(tx), used = await servicesOf(tx, plan.id), need = neededFor(used), today = todayHere(), own = extrasOf(plan.lines);
  if (plan.status === "suspended") throw new Refused("sub.suspended");
  if ((pack && !prices.packages.some((p) => p.id === pack)) || extras.some((x) => COMING.includes(x) && !own.includes(x))) throw new NotAllowed();
  const next = changePlan(plan.lines, prices, today, pack, extras, need.includes("menu") || !extras.includes("reservations"));
  if (text(next) === text(plan.lines)) throw new Refused("sub.noChange");
  const stays = new Set(openLines(next).flatMap((l) => covers(l, prices)));
  if (need.some((s) => !stays.has(s))) throw new Refused("sub.inUse"); // guests still use it, so the services come first
  await saveLines(tx, plan.id, plan.lines, next);
  await logPlan(tx, me, plan.id, plan.lines, next);
}
export const savePlan = (me: string, c: z.output<typeof planChange>) => asMember(me, async (tx) => moveTo(tx, me, await lockPlan(tx, c.branch), c.pack, c.extras));

const upsert = (tx: Tx, branch: string, values: { free_until?: string | null; functions_off?: string[] }) => tx.insertInto("shop_billing").values({ branch_id: branch, ...values }).onConflict((c) => c.column("branch_id").doUpdateSet(values)).execute();
export const saveFree = (me: string, f: z.output<typeof freePeriod>) =>
  asMember(me, async (tx) => {
    await lockPlan(tx, f.branch);
    await upsert(tx, f.branch, { free_until: f.free });
    await logForShop(tx, me, f.branch, "plan_free", f.free ? `${f.free.split("-").reverse().join(".")}.` : "–");
  });

export const savePrices = (me: string, a: z.output<typeof agreedPrices>) =>
  asMember(me, async (tx) => {
    const plan = await lockPlan(tx, a.branch), open = openLines(plan.lines);
    if (Object.keys(a.prices).some((id) => !open.some((l) => l.id === id))) throw new Refused("setup.stale"); // the subscription changed meanwhile
    const next = agreePrice(plan.lines, todayHere(), a.prices);
    await saveLines(tx, a.branch, plan.lines, next);
    if (monthly(next) !== monthly(plan.lines)) await logForShop(tx, me, a.branch, "plan_prices", perMonth(plan.lines, next));
  });

/** Only a paid function can be switched on. */
async function switchOne(tx: Tx, me: string, plan: Plan, name: FunctionName, on: boolean) {
  const needs = FUNCTIONS[name];
  if (on && needs && !paidServices(plan.lines, await readPrices(tx), todayHere()).has(needs)) throw new Refused("mod.needPaid");
  await upsert(tx, plan.id, { functions_off: [...plan.off.filter((x) => x !== name), ...(on ? [] : [name])] });
  await logForShop(tx, me, plan.id, `${name}_${on ? "on" : "off"}`, "");
}
export const switchFunction = (me: string, s: z.output<typeof functionSwitch>) => asMember(me, async (tx) => switchOne(tx, me, await lockPlan(tx, s.branch), s.name, s.on));

// ---------- Requests ----------
/** What a request would make of the subscription. */
export function asked(r: { kind: string; ref: string }, lines: Line[]): { pack: string; extras: PaidService[] } {
  const extras = extrasOf(lines), ref = r.ref as PaidService;
  return { pack: r.kind === "package" ? r.ref : packageOf(lines), extras: r.kind === "on" ? [...extras, ref] : r.kind === "off" ? extras.filter((x) => x !== ref) : extras };
}

/** The owner asks. Nothing changes until Admin approves. A second tap does not make a second request. */
export const askPlan = (me: string, a: z.output<typeof planAsk>) =>
  asMember(me, async (tx) => {
    const [plan] = await readPlans(tx, a.branch), prices = await readPrices(tx), today = todayHere();
    if (plan?.status !== "active") throw new NotAllowed();
    const has = paidServices(plan.lines, prices, today), ref = a.ref as PaidService, alone = ref in prices.services && !COMING.includes(ref) && !BY_SETUP.includes(ref), name = a.ref as FunctionName;
    const fits = a.kind === "package" ? prices.packages.some((p) => p.id === a.ref) && packageOf(plan.lines) !== a.ref : a.kind === "on" ? alone && !has.has(ref) : a.kind === "off" ? alone && extrasOf(plan.lines).includes(ref)
      : plan.off.includes(name) && (!FUNCTIONS[name] || has.has(FUNCTIONS[name]));
    if (!fits) throw new NotAllowed();
    const done = await tx.insertInto("plan_requests").values({ branch_id: a.branch, kind: a.kind, ref: a.ref, user_id: me, package_before: packageOf(plan.lines) }).onConflict((c) => c.columns(["branch_id", "kind", "ref"]).where("status", "=", "pending").doNothing()).executeTakeFirst();
    if (done.numInsertedOrUpdatedRows) await logForShop(tx, me, a.branch, "plan_asked", "");
  });

export const answerPlan = (me: string, a: z.output<typeof planAnswer>) =>
  asMember(me, async (tx) => {
    const plan = await lockPlan(tx, a.branch), r = await tx.selectFrom("plan_requests").select(["kind", "ref"]).where("id", "=", a.id).where("branch_id", "=", a.branch).where("status", "=", "pending").executeTakeFirst();
    if (!r) throw new NotAllowed(); // answered meanwhile
    if (a.yes && r.kind === "function") await switchOne(tx, me, plan, r.ref as FunctionName, true);
    else if (a.yes) { const { pack, extras } = asked(r, plan.lines); await moveTo(tx, me, plan, pack, extras); }
    else await logForShop(tx, me, a.branch, "plan_refused", a.reason_text);
    await tx.updateTable("plan_requests").set({ status: a.yes ? "approved" : "rejected", answered_at: new Date(), answered_by: me, reason: a.yes ? "" : a.reason_text }).where("id", "=", a.id).execute();
  });

// ---------- Together with the status of the shop ----------
/** A new shop: what its services cost, or a package. The free months begin when it is active. */
export async function firstPlan(tx: Tx, branch: string, services: readonly string[], pack: string, active: boolean) {
  const prices = await readPrices(tx), today = todayHere(), inside = prices.packages.find((p) => p.id === pack)?.services ?? [];
  if (pack && !prices.packages.some((p) => p.id === pack)) throw new NotAllowed();
  await saveLines(tx, branch, [], changePlan([], prices, today, pack, neededFor(services).filter((s) => s !== "menu" && !inside.includes(s)), neededFor(services).includes("menu")));
  if (active) await upsert(tx, branch, { free_until: freeFrom(today, (await readBillingSettings(tx)).free_months) });
}
/** Before the status changes. Approval starts the free months, a suspended shop pays until the end of the month. */
export async function planForStatus(tx: Tx, branch: string, status: string) {
  const plan = await lockPlan(tx, branch), today = todayHere(), waited = plan.status === "pending" || plan.status === "rejected";
  let next = plan.lines;
  if (status === "active" && plan.status !== "active") {
    next = resumePlan(next, today);
    // Never active before: everything begins with the approval. Otherwise the earlier months stay as they were.
    if (waited && !plan.lines.some((l) => l.stopped)) {
      next = startPlan(next, today);
      if (!plan.freeUntil) await upsert(tx, branch, { free_until: freeFrom(today, (await readBillingSettings(tx)).free_months) });
    }
  } else if (status !== "active" && plan.status === "active") next = stopPlan(next, today);
  await saveLines(tx, branch, plan.lines, next);
}

// ---------- The price list and Klopa's company ----------
const settingsLog = (tx: Tx, me: string, key: string) => writeLog(tx, me, null, "settings_changed", { key });
async function changeSettings(tx: Tx, values: Partial<BillingSettings>) {
  const done = await tx.updateTable("billing_settings").set(values).executeTakeFirst();
  if (!done.numUpdatedRows) throw new NotAllowed();
}
export const saveKlopa = (me: string, c: z.output<typeof klopaCompany>) => asMember(me, async (tx) => { await changeSettings(tx, c); await settingsLog(tx, me, "plat.company"); });
export const switchVat = (me: string, s: z.output<typeof vatSwitch>) =>
  asMember(me, async (tx) => { await changeSettings(tx, { vat_on: s.on }); await writeLog(tx, me, null, "settings_changed", { key: "plat.vat", to: s.on ? "plat.on" : "plat.off" }); });

/** New prices are for new subscriptions. What is inside a package changes at once for everybody who has it. */
export const savePriceList = (me: string, p: z.output<typeof priceList>) =>
  asMember(me, async (tx) => {
    await changeSettings(tx, { free_months: p.free_months });
    await sql`select 1 from packages for update`.execute(tx);
    const before = await readPrices(tx), after = { ...before, packages: before.packages.map((x) => ({ ...x, services: p.packages.find((y) => y.id === x.id)?.services ?? x.services })) }, today = todayHere();
    // A service that a shop uses now may not disappear from its package.
    for (const plan of await readPlans(tx)) {
      const need = neededFor(await servicesOf(tx, plan.id)), had = paidServices(plan.lines, before, today), has = paidServices(plan.lines, after, today);
      if (need.some((s) => had.has(s) && !has.has(s))) throw new Refused("plans.inUse");
    }
    for (const x of p.packages) {
      const done = await tx.updateTable("packages").set({ name_bs: x.name_bs, name_en: x.name_en, price: x.price, services: x.services }).where("id", "=", x.id).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    }
    for (const s of p.services) await tx.updateTable("service_prices").set({ price: s.price }).where("service", "=", s.service).execute();
    await settingsLog(tx, me, "adm.plans");
  });

// ---------- Numbers for Admin ----------
export const ENDING_DAYS = 14;
/** The income of these days, as if every shop paid the same all the time. */
export const income = (plans: Plan[], today: string, days: number) => Math.round((plans.filter((p) => p.status === "active" && !isFree(p, today)).reduce((n, p) => n + p.lines.filter((l) => isPaid(l, today)).reduce((m, l) => m + l.price, 0), 0) * days) / 30);

/** How often one shop used its services in a month. */
export const readUse = (me: string, branch: string, month: string) =>
  asMember(me, async (tx) => {
    const from = sql`(${firstDay(month)}::timestamp at time zone 'Europe/Sarajevo')`, to = sql`(${firstDay(monthPlus(month, 1))}::timestamp at time zone 'Europe/Sarajevo')`;
    const { rows } = await sql<{ service: PaidService; n: string; last: Date | null }>`
      select 'menu' as service, coalesce(sum(n), 0) as n, max(day)::timestamptz as last from shop_counts where branch_id = ${branch} and what = 'menu' and to_char(day, 'YYYY-MM') = ${month}
      union all select 'languages', cardinality(languages), null from branches where id = ${branch}
      union all select 'orders', count(*), max(created_at) from orders where branch_id = ${branch} and kind = 'order' and channel <> 'tables' and created_at >= ${from} and created_at < ${to}
      union all select 'tables', count(*), max(created_at) from orders where branch_id = ${branch} and kind = 'order' and channel = 'tables' and created_at >= ${from} and created_at < ${to}
      union all select 'reservations', count(*), max(created_at) from bookings where branch_id = ${branch} and created_at >= ${from} and created_at < ${to}
      union all select 'campaigns', count(*), max(created_at) from orders where branch_id = ${branch} and code <> '' and status not in ('rejected', 'cancelled') and created_at >= ${from} and created_at < ${to}
      union all select 'loyalty', count(*), max(at) from loyalty_log where branch_id = ${branch} and what in ('stamp', 'manual') and not undone and at >= ${from} and at < ${to}
      union all select 'reviews', coalesce(sum(n), 0), max(day)::timestamptz from shop_counts where branch_id = ${branch} and what = 'google' and to_char(day, 'YYYY-MM') = ${month}`.execute(tx);
    return rows.map((r) => ({ ...r, n: Number(r.n) }));
  });
