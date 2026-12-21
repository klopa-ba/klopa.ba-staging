import { translator, type Lang, type TextKey } from "@/i18n/texts";
import type { ServicesNow } from "@/server/admin-shops";
import { Icon } from "./Icon";
import { Pill, SERVICE_ICON } from "./kit";

/** What is published now, and what was before. */
export function ServicesNowPanel({ lang, now }: { lang: Lang; now: ServicesNow }) {
  const t = translator(lang), when = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Sarajevo" });
  const names = (list: string[]) => list.map((s) => t(`service.${s}` as TextKey)).join(", ");
  return (
    <>
      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>{t("setup.current")}</h2>
        {now.services.map((s) => <div key={s} className="list-line"><Icon name={SERVICE_ICON[s]} /><strong className="grow">{t(`service.${s}`)}</strong><Pill tone="green">{t("status.active")}</Pill></div>)}
        <div className="list-line"><Icon name="pin" /><span className="grow">{t("admin.visible")}</span><Pill>{t(now.listed ? "services.market" : "shops.link")}</Pill></div>
      </section>
      {now.history.length > 0 && (
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>{t("setup.history")}</h2>
          {now.history.map((h) => <div key={h.id} className="list-line"><span className="grow">{when.format(h.at)} · {t(h.listed ? "services.market" : "shops.link")}<br /><small>{names(h.services_before)} → {names(h.services)}</small></span></div>)}
        </section>
      )}
    </>
  );
}
