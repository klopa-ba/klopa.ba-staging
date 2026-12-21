import { z } from "zod";
import { readPhoto } from "@/server/photos";

/** One photo. A changed photo has a new address, so the browser may keep this one. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const bytes = await readPhoto(id.data, new URL(request.url).searchParams.get("size") === "large" ? "large" : "small");
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" },
  });
}
