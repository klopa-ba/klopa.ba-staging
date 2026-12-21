import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { SiteFrame } from "@/ui/frames";
import { Empty } from "@/ui/kit";

export default async function SentPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params, t = translator(lang);
  return <SiteFrame lang={lang} elsewhere><div className="page narrow"><Empty title={t("apply.sentTitle")} text={t("apply.sentText")} pic="wrap"><Link href="/" className="btn">{t("apply.home")}</Link></Empty></div></SiteFrame>;
}
