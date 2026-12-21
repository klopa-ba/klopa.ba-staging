/** How to reach the online database. Used by the app and by scripts/online.ts. */
export function onlineConnection(address: string) {
  const url = new URL(address);
  url.searchParams.delete("sslmode"); // decided below, for everybody the same
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  // Encrypted. The certificate is not compared with the one of Supabase yet, see docs/SECURITY.md.
  return { connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false } };
}
