import type { Metadata } from "next";
import { translator, type Lang } from "@/i18n/texts";
import { SmallFrame } from "@/ui/frames";
import { ForgotPassword } from "@/ui/PasswordForms";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("password.forgot") });

export default async function Page({ params }: Props) {
  const { lang } = await params;
  return <SmallFrame lang={lang} title={translator(lang)("business.name")}><ForgotPassword lang={lang} /></SmallFrame>;
}
