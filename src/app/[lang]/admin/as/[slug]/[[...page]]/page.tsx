import { notFound } from "next/navigation";
import type { Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import Home from "@/app/[lang]/business/(inside)/shop/[slug]/page";
import Billing from "@/app/[lang]/business/(inside)/shop/[slug]/billing/page";
import Invoice from "@/app/[lang]/business/(inside)/shop/[slug]/billing/[id]/page";
import Cash from "@/app/[lang]/business/(inside)/shop/[slug]/cash/page";
import Complaints from "@/app/[lang]/business/(inside)/shop/[slug]/complaints/page";
import Daily from "@/app/[lang]/business/(inside)/shop/[slug]/daily/page";
import Delivery from "@/app/[lang]/business/(inside)/shop/[slug]/delivery/page";
import Driver from "@/app/[lang]/business/(inside)/shop/[slug]/driver/page";
import Google from "@/app/[lang]/business/(inside)/shop/[slug]/google/page";
import Help from "@/app/[lang]/business/(inside)/shop/[slug]/help/page";
import History from "@/app/[lang]/business/(inside)/shop/[slug]/history/page";
import Kitchen from "@/app/[lang]/business/(inside)/shop/[slug]/kitchen/page";
import Languages from "@/app/[lang]/business/(inside)/shop/[slug]/languages/page";
import Reports from "@/app/[lang]/business/(inside)/shop/[slug]/reports/page";
import Loyalty from "@/app/[lang]/business/(inside)/shop/[slug]/loyalty/page";
import Marketing from "@/app/[lang]/business/(inside)/shop/[slug]/marketing/page";
import Menu from "@/app/[lang]/business/(inside)/shop/[slug]/menu/page";
import Messages from "@/app/[lang]/business/(inside)/shop/[slug]/messages/page";
import NewOrder from "@/app/[lang]/business/(inside)/shop/[slug]/new/page";
import Notifications from "@/app/[lang]/business/(inside)/shop/[slug]/notifications/page";
import Orders from "@/app/[lang]/business/(inside)/shop/[slug]/orders/page";
import Promotions from "@/app/[lang]/business/(inside)/shop/[slug]/promotions/page";
import Recent from "@/app/[lang]/business/(inside)/shop/[slug]/recent/page";
import Reservations from "@/app/[lang]/business/(inside)/shop/[slug]/reservations/page";
import Reviews from "@/app/[lang]/business/(inside)/shop/[slug]/reviews/page";
import Services from "@/app/[lang]/business/(inside)/shop/[slug]/services/page";
import Settings from "@/app/[lang]/business/(inside)/shop/[slug]/settings/page";
import Tables from "@/app/[lang]/business/(inside)/shop/[slug]/tables/page";
import Waiter from "@/app/[lang]/business/(inside)/shop/[slug]/waiter/page";

export const instant = false; // private page: read fresh for each person

const PAGES = { "": Home, billing: Billing, cash: Cash, complaints: Complaints, daily: Daily, delivery: Delivery, driver: Driver, google: Google, help: Help, history: History, kitchen: Kitchen, languages: Languages, loyalty: Loyalty, marketing: Marketing, menu: Menu, messages: Messages, new: NewOrder, notifications: Notifications, orders: Orders, promotions: Promotions, recent: Recent, reports: Reports, reservations: Reservations, reviews: Reviews, services: Services, settings: Settings, tables: Tables, waiter: Waiter };

export default async function AsShopPage({ params, searchParams }: { params: Promise<{ lang: Lang; slug: string; page?: string[] }>; searchParams: Promise<Record<string, string | string[]>> }) {
  await requireAdmin();
  const name = (await params).page?.join("/") ?? "";
  const [first, id, more] = (await params).page ?? [];
  if (first === "billing" && id && !more) return <Invoice params={params.then((p) => ({ ...p, id }))} as />;
  if (!Object.hasOwn(PAGES, name)) notFound();
  const Page = PAGES[name as keyof typeof PAGES];
  return <Page params={params} searchParams={searchParams} as />;
}
