import { z } from "zod";
import { getAdmin, getMember } from "@/server/access";
import { readPulse } from "@/server/orders";

/** Open pages of a shop ask here every few seconds whether something is new. The answer is small. */
export async function GET(_: Request, { params }: { params: Promise<{ branch: string }> }) {
  const me = (await getMember()) ?? (await getAdmin()), branch = z.uuid().safeParse((await params).branch), headers = { "Cache-Control": "private, no-store" };
  if (!me || !branch.success) return Response.json({ error: "error.notAllowed" }, { status: 403, headers });
  return Response.json(await readPulse(me.id, branch.data), { headers });
}
