import type { Metadata } from "next";
import { translator, type Lang } from "@/i18n/texts";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("admin.name") });

/** Phase 1 puts the sign-in here. Until then the portal shows no data. */
export default async function AdminPage({ params }: Props) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang} label={t("admin.name")}>
      <h1>{t("admin.name")}</h1>
      <p className="muted">{t("portal.soon")}</p>
    </PortalFrame>
  );
}
