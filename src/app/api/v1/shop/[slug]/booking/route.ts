import { z } from "zod";
import { isLang } from "@/i18n/texts";
import { readForGuest } from "@/server/guest-bookings";

/** Free times and tables for the form of a guest. It never says who reserved. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const query = new URL(request.url).searchParams, lang = query.get("lang"), edit = z.uuid().optional().safeParse(query.get("edit") ?? undefined);
  const data = edit.success ? await readForGuest((await params).slug, isLang(lang) ? lang : "bs", edit.data) : null;
  return data ? Response.json(data, { headers: { "Cache-Control": "no-store" } }) : new Response("Not found.", { status: 404 });
}
