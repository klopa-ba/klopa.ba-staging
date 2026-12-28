/* Prepares the online database. Vercel runs it before every build (see vercel.json), so nobody needs the password of the database
   on their own computer. If something fails, nothing is changed and the old version of the site stays online. */
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { emailLine } from "../src/config/email";
import { googleLine } from "../src/config/google";
import { isOpenToAll } from "../src/core/test-access";
import { onlineConnection } from "../src/db/online";
import { portalLines, prepareOnline, wrongSettings } from "./online-db";

async function main() {
  // A preview of another branch must not change the database of the real staging site.
  if (process.env.VERCEL_ENV !== "production") return console.log("Not the production site: the database stays as it is.");
  const wrong = wrongSettings(process.env);
  if (wrong.length) throw new Error(`Check the settings in Vercel (Settings, Environment Variables):\n${wrong.map((w) => `  - ${w}`).join("\n")}`);

  const client = new Client({ ...onlineConnection(process.env.DATABASE_URL!), connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    const db = {
      exec: (sql: string) => client.query(sql),
      query: async <T>(sql: string, values?: unknown[]) => ({ rows: (await client.query(sql, values)).rows as T[] }),
    };
    for (const line of await prepareOnline(db, process.env)) console.log(line);
  } finally {
    await client.end();
  }
  if (isOpenToAll(process.env.STAGING_PASSWORD)) console.log("The site is open to everybody, without the shared password.");
  for (const line of portalLines(process.env)) console.log(line);
  console.log(googleLine(process.env));
  console.log(emailLine(process.env));
  if (!process.env.WEB_URL) console.log("WEB_URL is empty: links and QR codes are wrong until you set it.");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error: Error) => {
    console.error(`\nThe online database is not ready, so the site was not changed.\n${error.message}\n`);
    process.exit(1);
  });
