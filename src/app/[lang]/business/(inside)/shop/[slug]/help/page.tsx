import { readShopCases } from "@/server/cases";
import { openShop, type ShopProps } from "@/server/shop-page";
import { CaseForm } from "@/ui/CaseForms";
import { CaseItem, topicText } from "@/ui/CaseItem";
import { WorkTitle } from "@/ui/kit";
import { clock } from "@/ui/RequestHistory";

export const instant = false; // private page: read fresh for each person

/** What this shop reported to Klopa, with the status and the answers. */
export default async function ShopHelpPage(props: ShopProps) {
  const { me, lang, t, shop, role } = await openShop(props, true), list = await readShopCases(me.id, shop.id), when = clock(lang);
  return (
    <>
      <WorkTitle title={t("help.title")} sub={t("help.shopSub")} />
      <div className="grid-2 wide-left">
        <section className="panel">
          <h2 className="tog-title">{t("help.mine")}</h2>
          {!list.length ? <p className="sm muted">{t("help.shopNone")}</p> : list.map((c) => (
            <CaseItem key={c.id} lang={lang} title={topicText(lang, c.topic, true)} about={<span className="num">{when.format(c.at)}</span>} text={c.text} status={c.status} steps={c.steps} rows={[c.sender !== "" && ["case.sender", c.sender]]} />
          ))}
        </section>
        <section className="panel stack">
          <div><h2>{t("help.new")}</h2><p className="sm muted">{t("help.shopText")}</p></div>
          {props.as ? <p className="notice">{t("help.adminLooks")}</p> : <CaseForm lang={lang} branch={shop.id} owner={role === "owner"} />}
        </section>
      </div>
    </>
  );
}
