import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { myOrders } from "@/server/customer-orders";
import { myReservations } from "@/server/guest-bookings";
import { SiteFrame } from "@/ui/frames";
import { MyBookings } from "@/ui/GuestBookings";
import { Empty } from "@/ui/kit";
import { MyOrders } from "@/ui/MyOrders";
import { SignInBox } from "@/ui/SignIn";

export const instant = false; // private page: read fresh for each person

/** Orders of the profile and reservations of this device. */
export default async function MyOrdersPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return (
    <SiteFrame lang={lang} at="orders">
      <title>{t("orders.mine")}</title>
      <div className="page narrow"><h1 className="page-title">{t("orders.mine")}</h1><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Mine lang={lang} /></Suspense></div>
    </SiteFrame>
  );
}
async function Mine({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), me = await getCustomer(), [list, bookings] = await Promise.all([me?.ready ? myOrders(me.id) : [], myReservations()]);
  return (
    <>
      {bookings.length > 0 && <section className="stack" style={{ marginBottom: 28 }}><h2>{t("book.mine")}</h2><MyBookings lang={lang} list={bookings} /></section>}
      {!me?.ready && <section className="panel stack"><div><h2>{t("guest.title")}</h2><p className="muted">{t("guest.text")}</p></div><SignInBox lang={lang} half={me?.email} /></section>}
      <MyOrders lang={lang} list={list} />
      {me?.ready && !list.length && !bookings.length && <Empty title={t("orders.noneTitle")} text={t("orders.noneText")}><Link className="btn" href="/">{t("cart.browse")}</Link></Empty>}
    </>
  );
}
