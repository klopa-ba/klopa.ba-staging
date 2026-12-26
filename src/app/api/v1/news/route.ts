import { getAdmin } from "@/server/access";
import { readNews } from "@/server/overview";

/** An open page of Admin asks here once a minute whether the bell has something new. The answer is small. */
export async function GET() {
  const me = await getAdmin(), headers = { "Cache-Control": "private, no-store" };
  if (!me) return Response.json(null, { status: 403, headers });
  const news = await readNews(me.id);
  return Response.json({ n: news.filter((x) => x.fresh).length, latest: news[0]?.at.getTime() ?? 0 }, { headers });
}
