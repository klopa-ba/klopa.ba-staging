import { driveTo, feeOf, kmText, openZones, ZONE_COLORS, type Area, type Drive, type Zone, type ZoneNo } from "@/core/delivery";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";

/* Small parts about delivery that pages of the server and the browser share. */

/** The number of a zone in the colour that it has on the map. */
export const ZoneKey = ({ n }: { n: number }) => <i className="zone-key" style={{ background: ZONE_COLORS[n as ZoneNo] }}>{n}</i>;
/** "oko 7 min, 2,4 km" */
export const driveText = (lang: Lang, d: Drive) => fill(translator(lang)("drive.about"), { n: d.minutes, km: kmText(d.km) });

/** What a delivery to the chosen place means: zone, price, minimum and time. The staff also sees the drive. */
export function RideFacts({ lang, zone, food, fee = feeOf(zone, food), prep, drive }: { lang: Lang; zone: Zone; food: number; /** Only when a code changes it. */ fee?: number; prep: number; drive?: ReturnType<typeof driveTo> }) {
  const t = translator(lang), fact = (name: string, value: React.ReactNode) => <div><dt>{name}</dt><dd className="num">{value}</dd></div>;
  return <dl className={`ride-facts ${drive ? "five" : ""}`}>{fact(t("zone.one"), <ZoneKey n={zone.n} />)}{fact(t("zone.fee"), fee ? formatMoney(fee) : t("free.free"))}{fact(t("zone.min"), formatMoney(zone.min))}{fact(t("zone.time"), `~${prep + zone.minutes} min`)}{drive && fact(t("drive.one"), driveText(lang, drive))}</dl>;
}

/** Price, minimum and time of every zone. The zone of the customer is marked. */
export function ZoneTable({ lang, area, prep, mine }: { lang: Lang; area: Area; prep: number; mine?: Zone | null }) {
  const t = translator(lang);
  return (
    <table className="zone-table">
      <thead><tr><th>{t("zone.one")}</th><th className="right">{t("zone.fee")}</th><th className="right">{t("zone.min")}</th><th className="right">{t("zone.time")}</th></tr></thead>
      <tbody>{openZones(area).map((z) => (
        <tr key={z.n} className={mine?.n === z.n ? "mine" : ""}><td><ZoneKey n={z.n} />{mine?.n === z.n && t("zone.you")}</td><td className="right num">{formatMoney(z.fee)}{z.free !== null && <small>{fill(t("free.short"), { n: formatMoney(z.free) })}</small>}</td><td className="right num">{formatMoney(z.min)}</td><td className="right num">~{prep + z.minutes} min</td></tr>
      ))}</tbody>
    </table>
  );
}
