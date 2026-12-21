import { getReadyCustomer } from "@/server/access";
import { myPulse } from "@/server/customer-orders";

/** The open page of a customer asks here whether an order has changed. The answer is small. */
export async function GET() {
  const me = await getReadyCustomer(), headers = { "Cache-Control": "private, no-store" };
  return me ? Response.json(await myPulse(me.id), { headers }) : Response.json(null, { status: 403, headers });
}
