import { Suspense } from "react";
import { redirect } from "next/navigation";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdminPassword } from "@/server/access";
import { SmallFrame } from "@/ui/frames";
import { ProtectForm } from "@/ui/ProtectForm";

/** Turns on the second check for an Admin account. Online, Admin cannot open anything else before that. */
export default async function ProtectPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params, t = translator(lang);
  return (
    <SmallFrame lang={lang} title={t("protect.title")}>
      <section className="panel stack"><Suspense><Protect lang={lang} /></Suspense></section>
    </SmallFrame>
  );
}

async function Protect({ lang }: { lang: Lang }) {
  if ((await requireAdminPassword()).protected) redirect("/");
  return <ProtectForm lang={lang} />;
}
