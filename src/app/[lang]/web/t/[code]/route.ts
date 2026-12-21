import { isTableCode } from "@/core/orders";
import { allowed, visitorAddress } from "@/server/limits";
import { startVisit } from "@/server/guest-orders";

/** The address inside the QR code of a table. This device then orders for the table, and the menu opens. */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params, slug = isTableCode(code) && (await allowed(`scan:${await visitorAddress()}`, 200)) ? await startVisit(code) : null;
  return new Response(null, { status: 303, headers: { Location: slug ? `/shop/${slug}` : "/table", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" } });
}
