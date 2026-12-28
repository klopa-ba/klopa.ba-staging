import { newsKey } from "@/core/newsletter";
import { allowed, visitorAddress } from "@/server/limits";
import { stopNews } from "@/server/newsletter";

/** The button "Unsubscribe" of Gmail and other mail programs sends this (List-Unsubscribe-Post). The answer is the same for a wrong link. */
export async function POST(_: Request, { params }: { params: Promise<{ key: string }> }) {
  if (!(await allowed(`news-stop:${await visitorAddress()}`, 300))) return new Response(null, { status: 429 });
  const input = newsKey.safeParse(await params);
  if (input.success) await stopNews(input.data.key);
  return new Response(null, { status: 200, headers: { "Cache-Control": "private, no-store" } });
}
