import { z } from "zod";
import { getAdmin, getMember } from "@/server/access";
import { readBannerPhoto } from "@/server/marketing";

/** The photo of a banner. A changed banner has a new address, so the browser may keep this one. One that waits for approval only its shop and Admin see. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id), none = () => new Response(null, { status: 404 });
  if (!id.success) return none();
  const bytes = (await readBannerPhoto(id.data)) ?? (await readBannerPhoto(id.data, ((await getMember()) ?? (await getAdmin()))?.id));
  return bytes ? new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } }) : none();
}
