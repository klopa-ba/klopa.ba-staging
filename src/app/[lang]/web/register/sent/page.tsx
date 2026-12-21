import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { PortalFrame } from "@/ui/PortalFrame";

export default async function SentPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang}>
      <h1>{t("apply.sentTitle")}</h1>
      <p>{t("apply.sentText")}</p>
      <p><Link href="/" className="button">{t("apply.home")}</Link></p>
    </PortalFrame>
  );
}
