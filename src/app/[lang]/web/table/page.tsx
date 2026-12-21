import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { SiteFrame } from "@/ui/frames";
import { Empty } from "@/ui/kit";

/** Opens when a scanned QR code is not valid any more. */
export default async function OldCodePage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang} elsewhere><div className="page narrow"><Empty title={t("table.badCode")} text={t("cart.noTable")}><Link className="btn" href="/">{t("cart.browse")}</Link></Empty></div></SiteFrame>;
}
