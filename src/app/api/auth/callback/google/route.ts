import { portalFor } from "@/config/portals";
import { finishGoogle } from "@/server/google";

/** Google sends customers back here. The only open address of the sign-in library, and only on the guest website. */
export const GET = async (request: Request) =>
  portalFor(request.headers.get("host")) === "web" ? finishGoogle(request) : new Response("Not found.", { status: 404 });
