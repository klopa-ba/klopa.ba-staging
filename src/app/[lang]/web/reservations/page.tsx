import { Suspense } from "react";
import { connection } from "next/server";
import { translator, type Lang } from "@/i18n/texts";
import { myReservations } from "@/server/guest-bookings";
import { SiteFrame } from "@/ui/frames";
import { MyBookings } from "@/ui/GuestBookings";

export const instant = false; // private page: read fresh for each person

/** Reservations of this guest. There is no account: this device keeps the private links. */
export default async function MyReservationsPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return (
    <SiteFrame lang={lang} elsewhere="reservations">
      <title>{t("book.mine")}</title>
      <div className="page narrow"><header className="page-title"><h1>{t("book.mine")}</h1></header><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Mine lang={lang} /></Suspense></div>
    </SiteFrame>
  );
}
async function Mine({ lang }: { lang: Lang }) {
  await connection();
  return <MyBookings lang={lang} list={await myReservations()} />;
}
