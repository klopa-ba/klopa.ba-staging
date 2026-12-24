import Link from "next/link";
import type { Prices } from "@/core/billing";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { deleteApplicationAction, rejectApplicationAction } from "@/server/actions";
import type { AdTerms, readRequests, Request } from "@/server/requests";
import { ActionButton } from "./ActionButton";
import { askText } from "./billing-text";
import { say } from "./kit";
import { Refuse } from "./Refuse";
import { answerText, clock, personText, planRows, RequestPill, Rows, serviceRows, type Row } from "./RequestHistory";

type Types = Awaited<ReturnType<typeof readRequests>>["types"];
const PAGE = { services: "services", plan: "package" } as const;

function rowsOf(lang: Lang, r: Request, prices: Prices, types: Types): Row[] {
  const t = translator(lang), day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  if (r.type === "services") return serviceRows(lang, r.data, prices, true);
  if (r.type === "plan") return [["req.wanted", askText(lang, r.data, prices)], ...planRows(lang, r.data, prices)];
  if (r.type === "ads") {
    const d = r.data, terms = (x: AdTerms) => [plural(lang, x.days, "days"), fill(t("pos.n"), { n: x.pos }), x.price ? formatMoney(x.price) : t("camp.gift")].join(", ");
    const other = d.asked && d.approved && terms(d.asked) !== terms(d.approved);
    return [
      ["req.who", personText(lang, d.who, "owner")],
      ["req.wanted", <>{t(`mkt.kind.${d.kind}`)}<br /><small>{d.asked ? `${terms(d.asked)}, ${fill(t("reqs.wantStart"), { n: day.format(d.want) })}` : t("req.unknown")}</small></>],
      r.status === "approved" && ["reqs.outcome", <>{d.approved ? terms(d.approved) : t("req.unknown")}{other && <><br /><small className="strong">{t("reqs.changedAd")}</small></>}</>],
      r.answered !== null && ["req.by", answerText(lang, d.automatic ? t("reqs.auto") : personText(lang, d.by), r.answered)],
      r.status === "rejected" && ["req.reason", d.reason || t("req.unknown")],
    ];
  }
  const a = r.data, gone = a.cleared_at !== null;
  return [
    ["req.who", gone ? t("apply.cleared") : <>{a.owner}{a.company && `, ${a.company}`}<br /><a className="link num" href={`tel:${a.phone.replace(/[^+0-9]/g, "")}`}>{a.phone}</a></>],
    ["shop.address", [a.address, a.city].filter(Boolean).join(", ")],
    ["req.wanted", <>{a.services.map((s) => t(`service.${s}` as TextKey)).join(", ")}<br /><small>{types.filter((x) => a.types.includes(x.id)).map((x) => say(lang, x)).join(", ")} · {t(a.listed ? "services.market" : "shops.link")}</small>{a.description && <><br /><small>{a.description}</small></>}</>],
    r.answered !== null && ["req.by", answerText(lang, a.by ?? t("req.unknown"), r.answered)],
    r.status === "rejected" && !gone && ["req.reason", a.reason || t("req.unknown")],
    a.cleared_at !== null && ["apply.clearedOn", day.format(a.cleared_at)],
  ];
}

/** One request of any kind. New shops are answered here, the others on the page where Admin has everything needed for the decision. */
export function RequestItem({ lang, r, prices, types }: { lang: Lang; r: Request; prices: Prices; types: Types }) {
  const t = translator(lang), open = r.status === "pending", name = r.type === "shop" ? r.data.name || r.shop?.name || t("apply.cleared") : r.shop!.name;
  const firms = r.shop?.firms.filter((f) => f !== name).join(", "), page = r.type === "ads" ? (open ? "/marketing?tab=requests" : "/marketing?tab=campaigns") : r.type === "shop" ? "" : `/shop/${r.shop!.slug}/${PAGE[r.type]}`;
  return (
    <details className="request-item" open={open}>
      <summary><span className="grow"><strong>{name}</strong><small>{t(`reqs.type.${r.type}`)}{firms && ` · ${firms}`} · <span className="num">{clock(lang).format(r.at)}</span></small></span><RequestPill lang={lang} status={r.status} /></summary>
      <Rows lang={lang} rows={rowsOf(lang, r, prices, types)} />
      <div className="row wrap">
        {r.type === "shop" && open && <><Link className="btn green small" href={`/new?application=${r.id}`} aria-label={`${t("apply.accept")}: ${name}`}>{t("apply.accept")}</Link><Refuse lang={lang} action={rejectApplicationAction} fields={{ id: r.id }} label="apply.reject" title="apply.rejectAsk" about={name} hint="req.klopaSees" /></>}
        {page && <Link className={`btn small ${open ? "" : "light"}`} href={page} aria-label={`${t(open ? "reqs.answer" : "adm.open")}: ${name}`}>{t(open ? "reqs.answer" : "adm.open")}</Link>}
        {r.shop && <Link className="btn light small" href={`/shop/${r.shop.slug}`} aria-label={`${t("reqs.toShop")}: ${name}`}>{t("reqs.toShop")}</Link>}
        {r.type === "shop" && !open && !r.data.cleared_at && <ActionButton lang={lang} action={deleteApplicationAction} fields={{ id: r.id }} label="apply.delete" about={name} look="light small" ask={{ title: t("apply.delete"), text: t("apply.deleteAsk") }} said="done.deleted" />}
      </div>
    </details>
  );
}
