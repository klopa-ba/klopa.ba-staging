import { FUNCTION_NAMES, FUNCTIONS, paidServices } from "@/core/billing";
import { switchFunctionAction } from "@/server/actions";
import { readBilling } from "@/server/billing";
import { openShop, type ShopProps } from "@/server/shop-page";
import { FUNCTION_TEXT } from "@/ui/billing-text";
import { Pill } from "@/ui/kit";
import { Toggle } from "@/ui/Toggle";
import { Icon } from "@/ui/Icon";

export const instant = false; // private page: read fresh for each person

const ICON = { daily: "clock", languages: "globe", google: "star", promotions: "percent", loyalty: "gift", reports: "chart", messages: "send", marketing: "megaphone", cash: "cash" } as const;

/** Switches for what is paid but should not work in this shop. The services themselves are on the page "Services". */
export default async function FunctionsPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props), { plan, prices, today } = await readBilling(me.id, shop.id), paid = paidServices(plan.lines, prices, today);
  return (
    <section className="module-group">
      <div style={{ marginBottom: 12 }}><h2>{t("mod.functions")}</h2><p className="sm muted">{t("mod.functionsText")}</p></div>
      <div className="module-grid">{FUNCTION_NAMES.map((f) => {
        const needs = FUNCTIONS[f], has = !needs || paid.has(needs), on = has && !plan.off.includes(f), name = t(FUNCTION_TEXT[f]);
        return (
          <article key={f} className={`panel module ${on ? "" : "off"}`}>
            <span className={`feed-ic ${on ? "green" : ""}`}><Icon name={ICON[f]} /></span>
            <div className="grow"><h3>{name}</h3><p>{t(`mod.text.${f}`)}</p>{!has && <Pill>{t("mod.needPaid")}</Pill>}</div>
            {has && <Toggle lang={lang} action={switchFunctionAction} fields={{ branch: shop.id, name: f }} on={on} name={name} yes="plat.on" no="plat.off" />}
          </article>
        );
      })}</div>
    </section>
  );
}
