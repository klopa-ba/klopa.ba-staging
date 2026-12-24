import { translator, type Lang } from "@/i18n/texts";
import type { ServicesNow } from "@/server/admin-shops";
import type { Offer } from "@/server/billing";
import { Icon } from "./Icon";
import { Pill, SERVICE_ICON } from "./kit";
import { ServiceHistory } from "./RequestHistory";

/** What is published now, and the requests and changes before. `people` is false for workers. */
export function ServicesNowPanel({ lang, now, offer, people }: { lang: Lang; now: ServicesNow; offer: Offer; people: boolean }) {
  const t = translator(lang);
  return (
    <>
      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>{t("setup.current")}</h2>
        {now.services.map((s) => <div key={s} className="list-line"><Icon name={SERVICE_ICON[s]} /><strong className="grow">{t(`service.${s}`)}</strong><Pill tone="green">{t("status.active")}</Pill></div>)}
        <div className="list-line"><Icon name="pin" /><span className="grow">{t("admin.visible")}</span><Pill>{t(now.listed ? "services.market" : "shops.link")}</Pill></div>
      </section>
      <ServiceHistory lang={lang} list={now.history} prices={offer?.prices} people={people} />
    </>
  );
}
