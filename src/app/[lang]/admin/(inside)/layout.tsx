import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { signOutAction } from "@/server/actions";
import { countApplications } from "@/server/applications";
import { ActionForm } from "@/ui/ActionForm";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang as Lang)("admin.name") });

/** Frame of the Admin portal after sign-in. Every page still checks the person itself. */
export default async function AdminLayout({ children, params }: Props) {
  const lang = (await params).lang as Lang;
  return (
    <PortalFrame lang={lang} label={translator(lang)("admin.name")} nav={<nav className="nav"><Suspense><Links lang={lang} /></Suspense></nav>}>
      {children}
    </PortalFrame>
  );
}

async function Links({ lang }: { lang: Lang }) {
  const me = await requireAdmin(), t = translator(lang), waiting = await countApplications(me.id);
  return (
    <>
      <Link href="/">{t("shops.all")}</Link>
      <Link href="/applications">{t("apply.list")}{waiting > 0 && ` (${waiting})`}</Link>
      <Link href="/activity">{t("log.title")}</Link>
      <Link href="/changes">{t("changes.title")}</Link>
      <Link href="/password">{t("password.title")}</Link>
      <ActionForm lang={lang} action={signOutAction} button="sign.out" quiet />
    </>
  );
}
