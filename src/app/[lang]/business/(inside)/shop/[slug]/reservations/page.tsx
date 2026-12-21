import { redirect } from "next/navigation";
import { readReservations } from "@/server/bookings";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Reservations } from "@/ui/Reservations";

export const instant = false; // private page: read fresh for each person

/** Owner, manager and waiter. The kitchen and drivers do not see who comes. */
export default async function ReservationsPage(props: ShopProps) {
  const { me, lang, shop, manages, base } = await openShop(props), data = await readReservations(me.id, shop.id);
  if (!data.hosts) redirect(base);
  return <Reservations lang={lang} shop={{ id: shop.id, name: shop.name }} data={data} manages={manages} settings={`${base}/settings`} paused={shop.paused.includes("reservations")} />;
}
