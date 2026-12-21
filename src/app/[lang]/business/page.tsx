import type { Metadata } from "next";
import { translator, type Lang } from "@/i18n/texts";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("business.name") });

/** Phase 1 puts the sign-in here. Until then the portal shows no data. */
export default async function BusinessPage({ params }: Props) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang} label={t("business.name")}>
      <h1>{t("business.name")}</h1>
      <p className="muted">{t("portal.soon")}</p>
    </PortalFrame>
  );
}
