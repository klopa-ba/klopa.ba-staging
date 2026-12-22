import { formatMoney } from "@/core/menu";
import { plural } from "@/i18n/texts";
import { readFunctions } from "@/server/billing";
import { readStaffCodes } from "@/server/codes";
import { readShopMessages } from "@/server/messages";
import { openShop, type ShopProps } from "@/server/shop-page";
import { FunctionOff } from "@/ui/FunctionOff";
import { WorkTitle } from "@/ui/kit";
import { BuyMessages, NewMessage } from "@/ui/Messages";
import { orderDate } from "@/ui/order-text";

export const instant = false; // private page: read fresh for each person

/** Messages to customers. The owner buys them, the owner and the manager send them. */
export default async function MessagesPage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true), owner = role === "owner";
  if (!klopa && !(await readFunctions(me.id, shop.id)).messages) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="messages" owner={owner} canAsk={!props.as} base={base} />;
  const [m, codes] = await Promise.all([readShopMessages(me.id, shop.id), readStaffCodes(me.id, shop.id)]);
  return (
    <>
      <WorkTitle title={t("msg.title")} sub={t("msg.sub")} />
      <div className="grid-2 wide-left">
        <NewMessage lang={lang} shop={shop} left={m.left} counts={m.counts} codes={codes} open={m.open} owner={owner} />
        <div className="stack">
          <BuyMessages lang={lang} branch={shop.id} left={m.left} prices={m.prices} open={m.open} />
          <p className="notice">{t("msg.consent")}</p>
        </div>
      </div>
      <section className="panel">
        <div className="panel-head"><div><h2>{t("msg.sent")}</h2><p>{t("msg.sentSub")}</p></div></div>
        {!m.sent.length ? <p className="muted sm">{t("msg.none")}</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t("common.date")}</th><th>{t("msg.one")}</th><th>{t("msg.who")}</th><th className="right">{t("msg.got")}</th><th className="right">{t("msg.read")}</th><th className="right">{t("msg.ordered")}</th><th className="right">{t("rep.revenue")}</th></tr></thead>
            <tbody>{m.sent.map((x) => (
              <tr key={x.id}>
                <td>{orderDate(x.at)}</td><td><strong>{x.title}</strong><small className="wrap-text">{x.text}{x.code && ` (${x.code})`}</small></td><td>{t(`msg.who.${x.audience}`)}</td>
                <td className="right num" aria-label={plural(lang, x.got, "customers")}>{x.got}</td><td className="right num">{x.read}</td><td className="right num">{x.ordered}</td><td className="right num">{formatMoney(x.sales)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
