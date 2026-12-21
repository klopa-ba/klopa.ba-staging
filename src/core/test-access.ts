/**
 * The shared test password in front of the whole staging site.
 * It only keeps strangers out. It does not replace accounts and permissions.
 */
export type TestAccess = "open" | "allowed" | "ask" | "not-configured";

export function testAccess(authorization: string | null, env: Record<string, string | undefined>): TestAccess {
  const password = env.STAGING_PASSWORD;
  if (!password) return env.VERCEL ? "not-configured" : "open"; // online without a password = closed
  if (!authorization?.startsWith("Basic ")) return "ask";
  const text = Buffer.from(authorization.slice(6), "base64").toString("utf8");
  return text.slice(text.indexOf(":") + 1) === password ? "allowed" : "ask";
}
