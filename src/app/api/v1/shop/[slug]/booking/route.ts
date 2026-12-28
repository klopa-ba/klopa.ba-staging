import { z } from "zod";
import { isLang } from "@/i18n/texts";
import { getReadyCustomer } from "@/server/access";
import { readForGuest } from "@/server/guest-bookings";

/** Free times and tables for the form of a guest. It never says who reserved. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const query = new URL(request.url).searchParams, lang = query.get("lang"), edit = z.uuid().optional().safeParse(query.get("edit") ?? undefined);
  const data = edit.success ? await readForGuest((await params).slug, isLang(lang) ? lang : "bs", edit.data) : null;
  const me = data && (await getReadyCustomer());
  return data ? Response.json({ ...data, me: me ? { name: me.name, phone: me.phone, email: me.email } : undefined }, { headers: { "Cache-Control": "no-store" } }) : new Response("Not found.", { status: 404 });
}
