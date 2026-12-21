import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { signOutAction } from "@/server/actions";
import { ActionForm } from "@/ui/ActionForm";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang as Lang)("business.name") });

/** Frame of the Business portal after sign-in. Every page still checks the person itself. */
export default async function BusinessLayout({ children, params }: Props) {
  const lang = (await params).lang as Lang;
  return (
    <PortalFrame lang={lang} label={translator(lang)("business.name")} nav={<nav className="nav"><Suspense><Links lang={lang} /></Suspense></nav>}>
      {children}
    </PortalFrame>
  );
}

async function Links({ lang }: { lang: Lang }) {
  const me = await requireMember(), t = translator(lang);
  return (
    <>
      <Link href="/">{t("shops.mine")}</Link>
      {me.isOwner && <Link href="/accounts">{t("accounts.title")}</Link>}
      {me.isOwner && <Link href="/activity">{t("log.title")}</Link>}
      <Link href="/password">{t("password.title")}</Link>
      <ActionForm lang={lang} action={signOutAction} button="sign.out" quiet />
    </>
  );
}
