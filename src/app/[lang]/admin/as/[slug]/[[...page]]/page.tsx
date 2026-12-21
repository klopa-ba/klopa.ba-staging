import { notFound } from "next/navigation";
import type { Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import Home from "@/app/[lang]/business/(inside)/shop/[slug]/page";
import Daily from "@/app/[lang]/business/(inside)/shop/[slug]/daily/page";
import Languages from "@/app/[lang]/business/(inside)/shop/[slug]/languages/page";
import Menu from "@/app/[lang]/business/(inside)/shop/[slug]/menu/page";
import Reservations from "@/app/[lang]/business/(inside)/shop/[slug]/reservations/page";
import Services from "@/app/[lang]/business/(inside)/shop/[slug]/services/page";
import Settings from "@/app/[lang]/business/(inside)/shop/[slug]/settings/page";

export const instant = false; // private page: read fresh for each person

const PAGES = { "": Home, daily: Daily, languages: Languages, menu: Menu, reservations: Reservations, services: Services, settings: Settings };

export default async function AsShopPage({ params }: { params: Promise<{ lang: Lang; slug: string; page?: string[] }> }) {
  await requireAdmin();
  const name = (await params).page?.join("/") ?? "";
  if (!Object.hasOwn(PAGES, name)) notFound();
  const Page = PAGES[name as keyof typeof PAGES];
  return <Page params={params} as />;
}
