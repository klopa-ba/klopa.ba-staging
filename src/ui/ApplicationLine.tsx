import Link from "next/link";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { rejectApplicationAction } from "@/server/actions";
import type { listApplications } from "@/server/applications";
import { ActionButton } from "./ActionButton";
import { say, VenueLogo } from "./kit";

type List = Awaited<ReturnType<typeof listApplications>>;

/** One shop that applied with the form on the guest website. */
export function ApplicationLine({ lang, a, types }: { lang: Lang; a: List["open"][number]; types: List["types"] }) {
  const t = translator(lang), logo = a.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="list-line wrap">
      <VenueLogo shop={{ color: "#5b4a52", logo_text: logo }} small />
      <div className="grow" style={{ minWidth: 190 }}>
        <strong>{a.name}</strong><br />
        <small>{types.filter((x) => a.types.includes(x.id)).map((x) => say(lang, x)).join(", ")}, {a.address}, {a.city}. {a.owner}{a.company && `, ${a.company}`}, <a className="link" href={`tel:${a.phone.replace(/[^+0-9]/g, "")}`}>{a.phone}</a>. {a.services.map((s) => t(`service.${s}` as TextKey)).join(", ")}{!a.listed && `. ${t("shops.link")}`}</small>
        {a.description && <><br /><small>{a.description}</small></>}
      </div>
      <Link className="btn green small" href={`/new?application=${a.id}`} aria-label={`${t("apply.accept")}: ${a.name}`}>{t("apply.accept")}</Link>
      <ActionButton lang={lang} action={rejectApplicationAction} fields={{ id: a.id }} label="apply.reject" about={a.name} look="danger small" ask={{ title: t("apply.rejectAsk"), text: a.name }} />
    </div>
  );
}
