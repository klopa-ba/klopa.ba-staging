import Link from "next/link";
import QRCode from "qrcode";
import { getStaffProgram } from "@/server/loyalty";
import { website } from "@/server/manage-shops";
import { getOrderRules } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { readTables } from "@/server/tables";
import { fill } from "@/i18n/texts";
import { WorkTitle } from "@/ui/kit";
import { rewardText } from "@/ui/loyalty-text";
import { Tables } from "@/ui/Tables";

export const instant = false; // private page: read fresh for each person

/** Tables and their QR codes. Only the owner and manager, because whoever has a code can order. */
export default async function TablesPage(props: ShopProps) {
  const { me, lang, t, shop, base } = await openShop(props, true), [tables, rules, site, program] = await Promise.all([readTables(me.id, shop.id), getOrderRules(me.id, shop.id), website(), getStaffProgram(me.id, shop.id)]);
  const cards = await Promise.all(tables.map(async ({ code, ...x }) => { const link = `${site}/t/${code}`; return { ...x, link, picture: `data:image/svg+xml;utf8,${encodeURIComponent(await QRCode.toString(link, { type: "svg", margin: 1 }))}` }; }));
  return (
    <>
      <WorkTitle title={t("table.title")} sub={t("table.sub")} />
      {!shop.services.includes("tables") && <p className="notice amber spaced">{t("table.offText")} <Link className="link" href={`${base}/services`}>{t("services.title")}</Link></p>}
      {site.includes("//localhost") && <p className="notice red spaced">{t("qr.local")}</p>}
      <Tables lang={lang} shop={{ id: shop.id, name: shop.name, color: shop.color }} tables={cards} rules={rules} loyalty={program && program.earnIn !== "online" ? `${fill(t("table.cardLoyalty"), { n: program.goal })} ${rewardText(lang, program)}` : undefined} />
    </>
  );
}
