import { tableState } from "@/server/guest-orders";
import { allowed, visitorAddress } from "@/server/limits";

/** The answer of the staff for the guest at a table. The cookie of the visit says which table. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await allowed(`answer:${await visitorAddress()}`, 6000))) return Response.json(null, { status: 429, headers });
  return Response.json(await tableState(new URL(request.url).searchParams.get("shop") ?? undefined), { headers });
}
