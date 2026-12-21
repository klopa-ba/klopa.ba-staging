import { isSecret } from "@/core/booking-links";
import { remember } from "@/server/guest-bookings";

/** The private link of a reservation. This device remembers it, then the list opens. A wrong link simply shows nothing new. */
export async function GET(_: Request, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  if (isSecret(secret)) await remember(secret);
  return new Response(null, { status: 303, headers: { Location: "/reservations", "Referrer-Policy": "no-referrer" } });
}
