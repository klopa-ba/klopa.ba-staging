import Link from "next/link";
import { FUNCTIONS, paidServices, type FunctionName } from "@/core/billing";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import { askPlanAction } from "@/server/actions";
import { readBilling } from "@/server/billing";
import { ActionButton } from "./ActionButton";
import { FUNCTION_TEXT } from "./billing-text";
import { Empty, Pill, WorkTitle } from "./kit";

/** Shown instead of a page whose function is off. The owner sees the reason and can ask for it, the staff only sees who can. */
export async function FunctionOff({ lang, me, branch, name, owner, canAsk, base }: { lang: Lang; me: string; branch: string; name: FunctionName; owner: boolean; canAsk: boolean; base: string }) {
  const t = translator(lang), title = t(FUNCTION_TEXT[name]), needs = FUNCTIONS[name];
  if (!owner) return <><WorkTitle title={title} /><Empty title={t("mod.offTitle")} text={t("mod.askOwner")} /></>;
  const { plan, prices, today, waiting } = await readBilling(me, branch), paid = !needs || paidServices(plan.lines, prices, today).has(needs), alone = !paid && needs !== "menu";
  const kind = paid ? "function" : "on", ref = paid ? name : needs!, asked = waiting.some((r) => r.kind === kind && r.ref === ref);
  return (
    <>
      <WorkTitle title={title} />
      <Empty title={t(paid ? "mod.offTitle" : "mod.notPaidTitle")} text={`${t(`mod.text.${name}`)}${paid ? "" : ` ${fill(t("mod.notPaid"), { n: formatMoney(prices.services[needs!]) })}`}`}>
        {asked ? <Pill tone="amber">{t("ask.waiting")}</Pill> : canAsk && plan.status === "active" && (paid || alone) ? <ActionButton lang={lang} action={askPlanAction} fields={{ branch, kind, ref }} label="mod.askLink" said="ask.sent" ask={{ title, text: t(paid ? "ask.moduleText" : "ask.text"), look: "" }} /> : <Link className="btn light" href={`${base}/${needs === "menu" && !paid ? "services" : "billing"}`}>{t(needs === "menu" && !paid ? "services.title" : "biz.billing")}</Link>}
      </Empty>
    </>
  );
}
