import "server-only";
import { headers } from "next/headers";

/** Where the pages of guests are. Online, WEB_URL must be set. */
export async function website() {
  const host = (await headers()).get("host") ?? "";
  return process.env.WEB_URL?.replace(/\/$/, "") || `http://${host.replace(/^(business|admin)\./, "")}`;
}
