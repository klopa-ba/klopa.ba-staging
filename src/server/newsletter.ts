import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { emailKey, inboxOf } from "@/config/email";
import { NEWS_A_DAY, NEWS_STEP, type newsletter } from "@/core/newsletter";
import { asMember, asSystem, systemDb } from "@/db";
import { fill, isLang, translator, type Lang } from "@/i18n/texts";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { website } from "./links";
import { sendMail } from "./mail";
import type { Tx } from "./menu";

/* The newsletter of Klopa. Only customers who agreed get it (customers.news_at), and that is read again right before each email.
   Every email has a link that stops it without signing in. Shops cannot write one: their messages stay inside the app (messages.ts). */

/** Works with all rights, after checking that this person is Admin. */
const asAdmin = <T>(me: string, work: (tx: Tx) => Promise<T>) =>
  asMember(me, async (tx) => {
    const { rows: [may] } = await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx);
    if (!may.ok) throw new NotAllowed();
    return asSystem(tx, () => work(tx));
  });
const agreed = (tx: Tx) => tx.selectFrom("customers as c").innerJoin("users as u", "u.id", "c.user_id").select(["c.user_id", "u.email"]).where("c.news_at", "is not", null).where("u.disabled", "=", false).execute();
/** How many may still go out today. */
const leftToday = async (tx: Tx) => Math.max(0, NEWS_A_DAY - Number((await tx.selectFrom("newsletter_receivers").select((e) => e.fn.countAll<string>().as("n")).where("sent_at", ">", sql<Date>`now() - interval '24 hours'`).executeTakeFirstOrThrow()).n));

// ---------- Admin ----------
export const readNewsletters = (me: string) =>
  asAdmin(me, async (tx) => {
    const people = await agreed(tx), shops = await tx.selectFrom("branches").select(["id", "name"]).where("status", "=", "active").orderBy("name").execute();
    const { rows } = await sql<{ id: string; got: string; waits: string }>`select newsletter_id as id, count(sent_at) as got, count(*) - count(sent_at) as waits from newsletter_receivers group by newsletter_id`.execute(tx);
    const list = await tx.selectFrom("newsletters").selectAll().orderBy("created_at", "desc").limit(100).execute(), counts = new Map(rows.map((r) => [r.id, r]));
    return {
      on: emailKey() !== null, agreed: people.length, /** On the test site only the shared inbox gets emails. */ reached: people.filter((p) => inboxOf(p.email)).length, leftToday: await leftToday(tx), shops,
      list: list.map((n) => ({ id: n.id, title: n.title_bs, text: n.text_bs, titleEn: n.title_en, textEn: n.text_en, shop: n.branch_id ?? "", at: (n.started_at ?? n.created_at).getTime(), started: n.started_at !== null, got: Number(counts.get(n.id)?.got ?? 0), waits: Number(counts.get(n.id)?.waits ?? 0) })),
    };
  });
export type Newsletters = Awaited<ReturnType<typeof readNewsletters>>;
export type Letter = Newsletters["list"][number];

/** A new draft or a change of one. The page makes the id, so a second tap does not save twice. */
export const saveNewsletter = (me: string, d: z.output<typeof newsletter>) =>
  asAdmin(me, async (tx) => {
    const row = { title_bs: d.nlTitle, text_bs: d.nlText, title_en: d.nlTitleEn, text_en: d.nlTextEn, branch_id: d.nlShop };
    const done = await tx.insertInto("newsletters").values({ id: d.id, user_id: me, ...row }).onConflict((c) => c.column("id").doUpdateSet(row).where("newsletters.started_at", "is", null)).executeTakeFirst();
    if (!done.numInsertedOrUpdatedRows) throw new Refused("nl.started");
  });
export const deleteNewsletter = (me: string, d: { id: string }) =>
  asAdmin(me, async (tx) => {
    const done = await tx.deleteFrom("newsletters").where("id", "=", d.id).where("started_at", "is", null).executeTakeFirst();
    if (!done.numDeletedRows) throw new Refused("nl.started");
  });

type Row = { id: string; title_bs: string; text_bs: string; title_en: string; text_en: string; slug: string | null; shop: string | null };
/** The button leads to the shop only while guests can open its page. */
const readLetter = (tx: Tx, id: string): Promise<Row | undefined> =>
  tx.selectFrom("newsletters as n").leftJoin("branches as b", (j) => j.onRef("b.id", "=", "n.branch_id").on("b.status", "=", "active")).select(["n.id", "n.title_bs", "n.text_bs", "n.title_en", "n.text_en", "b.slug", "b.name as shop"]).where("n.id", "=", id).executeTakeFirst();
function mailLetter(n: Row, to: { email: string; lang: Lang; key: string; once: string }, site: string, test = false) {
  const t = translator(to.lang), english = to.lang === "en" && n.title_en !== "", stop = `${site}/newsletter/${to.key}`;
  return sendMail({
    use: "newsletter", to: to.email, subject: `${test ? `[${t("nl.test")}] ` : ""}${english ? n.title_en : n.title_bs}`, text: (english ? n.text_en : n.text_bs).split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean),
    link: n.slug ? { text: fill(t("nl.openShop"), { n: n.shop ?? "" }), href: `${site}/shop/${n.slug}` } : { text: t("nl.openKlopa"), href: site },
    quit: { why: t("nl.why"), text: t("nl.stop"), href: stop, post: `${site}/api/v1/newsletter/${to.key}` }, once: to.once,
  });
}

/** Only to the shared inbox, so Admin sees it before anybody else. In both languages, when there are two. */
export async function testNewsletter(me: string, d: { id: string }) {
  const on = emailKey(), site = await website(), n = await asAdmin(me, (tx) => readLetter(tx, d.id));
  if (!on) throw new Refused("nl.off");
  if (!n) throw new NotAllowed();
  for (const lang of n.title_en ? ["bs", "en"] as const : ["bs"] as const)
    if (!(await mailLetter(n, { email: on.inbox, lang, key: "test", once: crypto.randomUUID() }, site, true))) throw new Refused("nl.notSent");
}

/** From now on the text is fixed, and the list of people too. */
export const startNewsletter = (me: string, d: { id: string }) =>
  asAdmin(me, async (tx) => {
    if (!emailKey()) throw new Refused("nl.off");
    const n = await tx.updateTable("newsletters").set({ started_at: new Date() }).where("id", "=", d.id).where("started_at", "is", null).returning("title_bs").executeTakeFirst();
    if (!n) throw new Refused("nl.started");
    const people = (await agreed(tx)).filter((p) => inboxOf(p.email));
    if (!people.length) throw new Refused("nl.nobody");
    await tx.insertInto("newsletter_receivers").values(people.map((p) => ({ newsletter_id: d.id, user_id: p.user_id }))).execute();
    await writeLog(tx, me, null, "newsletter_sent", { about: n.title_bs });
  });

/** The next person. Marked as sent before the email goes out, so two open pages never send twice. Whoever stopped the newsletter meanwhile leaves the list. */
const nextPerson = (id: string) =>
  systemDb().transaction().execute(async (tx) => {
    await sql`delete from newsletter_receivers r using customers c, users u where r.newsletter_id = ${id} and r.sent_at is null and c.user_id = r.user_id and u.id = r.user_id and (c.news_at is null or u.disabled)`.execute(tx);
    if (!(await leftToday(tx))) return "tomorrow" as const;
    const { rows: [who] } = await sql<{ user_id: string }>`update newsletter_receivers set sent_at = now(), tries = tries + 1 where newsletter_id = ${id} and user_id =
      (select user_id from newsletter_receivers where newsletter_id = ${id} and sent_at is null order by tries, user_id limit 1 for update skip locked) returning user_id`.execute(tx);
    if (!who) return null;
    return tx.selectFrom("customers as c").innerJoin("users as u", "u.id", "c.user_id").select(["c.user_id", "c.lang", "c.news_key", "u.email"]).where("c.user_id", "=", who.user_id).executeTakeFirstOrThrow();
  });
export type Step = { left: number; /** Why it stopped before the end. */ stopped?: "tomorrow" | "failed" };
/** Sends to the next few people. After a failure the person waits again, and Admin can continue later. */
export async function continueNewsletter(me: string, d: { id: string }): Promise<Step> {
  const site = await website(), n = await asAdmin(me, (tx) => readLetter(tx, d.id));
  if (!emailKey()) throw new Refused("nl.off");
  if (!n) throw new NotAllowed();
  let stopped: Step["stopped"];
  for (let i = 0; i < NEWS_STEP && !stopped; i++) {
    const who = await nextPerson(d.id);
    if (!who) break;
    if (who === "tomorrow") { stopped = who; break; }
    if (await mailLetter(n, { email: who.email, lang: isLang(who.lang) ? who.lang : "bs", key: who.news_key, once: `newsletter/${n.id}/${who.user_id}` }, site)) continue;
    await systemDb().updateTable("newsletter_receivers").set({ sent_at: null }).where("newsletter_id", "=", n.id).where("user_id", "=", who.user_id).execute();
    stopped = "failed";
  }
  const { waits } = await systemDb().selectFrom("newsletter_receivers").select((e) => e.fn.countAll<string>().as("waits")).where("newsletter_id", "=", n.id).where("sent_at", "is", null).executeTakeFirstOrThrow(), left = Number(waits);
  return left && stopped ? { left, stopped } : { left };
}

// ---------- The customer ----------
export const saveMyNews = (me: string, on: boolean, lang: Lang) => systemDb().updateTable("customers").set(on ? { news_at: new Date(), lang } : { news_at: null }).where("user_id", "=", me).execute();
/** Is the newsletter on for the person with this link? Null for a wrong link. */
export async function newsByKey(key: string) {
  const row = await systemDb().selectFrom("customers").select("news_at").where("news_key", "=", key).executeTakeFirst();
  return row ? row.news_at !== null : null;
}
export const stopNews = (key: string) => systemDb().updateTable("customers").set({ news_at: null }).where("news_key", "=", key).execute();
