import type { Metadata } from "next";
import { translator, type Lang } from "@/i18n/texts";
import { SignInPage } from "@/ui/pages";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("business.name") });

export default async function Page({ params }: Props) {
  return <SignInPage lang={(await params).lang} portal="business" />;
}
