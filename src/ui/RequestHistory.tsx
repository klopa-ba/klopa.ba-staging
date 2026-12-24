import type { ReactNode } from "react";
import type { Published } from "@/core/admin-input";
import type { Prices } from "@/core/billing";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import type { Billing, PastPlan } from "@/server/billing";
import type { PastRequest, Person } from "@/server/request-history";
import { askText, packageName } from "./billing-text";
import { Pill, type Tone } from "./kit";

/* What a shop asked for, who answered and what came out of it. The same for the shop and for Admin. */

const FIRST = 5;
const TONE: Record<string, Tone> = { pending: "amber", approved: "green", rejected: "red", replaced: "", published: "green" };
export const clock = (lang: Lang) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Sarajevo" });

/** "Name, Vlasnik", "Klopa" or "Nije zabilježeno". */
export function personText(lang: Lang, who: Person | null, role?: string | null) {
  const t = translator(lang);
  if (!who) return t("req.unknown");
  if (who.klopa) return who.name ? `${who.name} (Klopa)` : "Klopa";
  return role === undefined ? who.name : `${who.name}, ${role ? t(`role.${role}` as TextKey) : t("req.roleUnknown")}`;
}

export type Row = [TextKey, ReactNode] | false;
export const RequestPill = ({ lang, status }: { lang: Lang; status: string }) => <Pill tone={TONE[status]}>{translator(lang)(`req.${status}` as TextKey)}</Pill>;
export const Rows = ({ lang, rows }: { lang: Lang; rows: Row[] }) => <dl className="detail-list">{rows.filter((r) => r !== false).map(([label, value]) => [<dt key={label}>{translator(lang)(label)}</dt>, <dd key={`${label}-`}>{value}</dd>])}</dl>;
/** Who answered, and under it when. */
export const answerText = (lang: Lang, who: ReactNode, at: Date) => <>{who}<br /><small>{clock(lang).format(at)}</small></>;

function Entry({ lang, title, status, at, rows }: { lang: Lang; title: string; status: string; at: Date; rows: Row[] }) {
  return (
    <article className="past-request">
      <div className="row between"><strong>{title}</strong><RequestPill lang={lang} status={status} /></div>
      <small className="muted num">{clock(lang).format(at)}</small>
      <Rows lang={lang} rows={rows} />
    </article>
  );
}

/** The newest ones are open to read, the older ones behind one line. */
function Entries({ lang, title, list }: { lang: Lang; title: TextKey; list: ReactNode[] }) {
  const t = translator(lang), old = list.slice(FIRST);
  if (!list.length) return null;
  return (
    <section className="panel">
      <h2 style={{ marginBottom: 8 }}>{t(title)}</h2>
      {list.slice(0, FIRST)}
      {old.length > 0 && <details><summary className="link">{t("req.older")} ({old.length})</summary>{old}</details>}
    </section>
  );
}

export function serviceRows(lang: Lang, r: PastRequest, prices: Prices | undefined, people: boolean): Row[] {
  const t = translator(lang);
  const show = (p: Published | null) => p ? <>{p.services.map((s) => t(`service.${s}` as TextKey)).join(", ")}<br /><small>{t(p.listed ? "services.market" : "shops.link")}{p.pack !== null && prices && ` · ${p.pack ? `${t("sub.package")} ${packageName(lang, p.pack, prices)}` : t("sub.custom")}`}</small></> : t("req.unknown");
  const who = r.answered && personText(lang, r.answered.who);
  return [
    people && ["req.who", r.asked ? personText(lang, r.asked.who, r.asked.role) : t(r.known ? "req.noRequest" : "req.unknown")],
    ["req.before", show(r.before)],
    r.wanted !== null && ["req.wanted", show(r.wanted)],
    r.status !== "pending" && ["req.outcome", r.published ? <>{show(r.published)}{r.other && <><br /><small className="strong">{t("req.other")}</small></>}</> : t("req.nothing")],
    people && r.answered !== null && [r.status === "replaced" ? "req.replacedBy" : r.asked ? "req.by" : "req.changedBy", r.asked ? answerText(lang, who, r.answered.at) : who],
    r.reason !== "" && ["req.reason", r.reason],
  ];
}

/** Services of one shop. `people` is false for workers, who only see what was published. */
export function ServiceHistory({ lang, list, prices, people }: { lang: Lang; list: PastRequest[]; prices?: Prices; people: boolean }) {
  return <Entries lang={lang} title="setup.history" list={list.map((r) => <Entry key={r.id} lang={lang} title={translator(lang)(r.asked ? "req.title" : "log.shop_services")} status={r.status} at={r.asked?.at ?? r.answered!.at} rows={serviceRows(lang, r, prices, people)} />)} />;
}

export function planRows(lang: Lang, r: PastPlan, prices: Prices): Row[] {
  const t = translator(lang);
  return [
    ["req.who", personText(lang, r.asked, "owner")],
    r.kind === "package" && ["req.before", r.package_before === null ? t("req.unknown") : r.package_before ? `${t("sub.package")} ${packageName(lang, r.package_before, prices)}` : t("sub.custom")],
    r.answered_at !== null && ["req.by", answerText(lang, personText(lang, r.answered), r.answered_at)],
    r.status === "rejected" && ["req.reason", r.reason || t("req.unknown")],
  ];
}

/** Answered requests for the subscription. Only the owner and Admin get them from the server. */
export const PlanHistory = ({ lang, billing: { answered, prices } }: { lang: Lang; billing: Billing }) =>
  <Entries lang={lang} title="req.answered" list={answered.map((r) => <Entry key={r.id} lang={lang} title={askText(lang, r, prices)} status={r.status} at={r.at} rows={planRows(lang, r, prices)} />)} />;
