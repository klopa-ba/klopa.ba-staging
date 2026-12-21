import { cookies } from "next/headers";
import { z } from "zod";
import { planRequest } from "@/core/floor";
import { isLang, LANG_COOKIE, type TextKey } from "@/i18n/texts";
import { getAdmin, getMember } from "@/server/access";
import { NotAllowed, Refused } from "@/server/accounts";
import { answerPlan } from "@/server/floor";

const no = (error: TextKey, status: number) => Response.json({ error }, { status });

/** Everything that the floor plan and the calendar of a shop ask for. JSON only, so a form on another website cannot use it. */
export async function POST(request: Request, { params }: { params: Promise<{ branch: string }> }) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return no("error.notAllowed", 415);
  const me = (await getMember()) ?? (await getAdmin()), branch = z.uuid().safeParse((await params).branch);
  if (!me || !branch.success) return no("error.notAllowed", 403);
  const body = await request.text(), input = planRequest.safeParse(body.length < 1_000_000 ? JSON.parse(body || "null") : null);
  if (!input.success) return no(/"type":"(layout|import)"/.test(body.slice(0, 40)) ? "floor.invalid" : "book.conflict", 400);
  const lang = (await cookies()).get(LANG_COOKIE)?.value;
  try {
    return Response.json(await answerPlan(me.id, branch.data, isLang(lang) ? lang : "bs", input.data));
  } catch (error) {
    if (error instanceof Refused) return no(error.text, 409);
    if (error instanceof NotAllowed || (error as { code?: string }).code === "42501") return no("error.notAllowed", 403);
    throw error;
  }
}
