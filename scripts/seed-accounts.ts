import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { hashPassword } from "better-auth/crypto";

/** Password of all test accounts. It works only in the database on your own computer. Never use it online. */
export const LOCAL_PASSWORD = "klopa-proba-2026";

const [ROMA, SONI, NANE, PARK] = [1, 2, 3, 4].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
const branch = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;

/** username, name, business, role, shops (an owner has all of them) */
const STAFF: [string, string, string, string, number[]][] = [
  ["roma.vlasnik", "Selma Test", ROMA, "owner", []],
  ["roma.menadzer", "Adnan Test", ROMA, "manager", [1, 2]],
  ["roma.konobar", "Lana Test", ROMA, "waiter", [1]],
  ["roma.kuhinja", "Kuhinja Roma", ROMA, "kitchen", [1]],
  ["panonika.tablet", "Tablet Panonika", ROMA, "waiter", [2]],
  ["sonihan.vlasnik", "Edin Test", SONI, "owner", []],
  ["sonihan.vozac", "Haris Test", SONI, "driver", [3]],
  ["nane.vlasnik", "Amina Test", NANE, "owner", []],
  ["nane.tablet", "Tablet Nane", NANE, "waiter", [4]],
  ["park.vlasnik", "Tarik Test", PARK, "owner", []],
];

/** 10 staff accounts and one Admin, all invented. */
export async function seedAccounts(db: PGlite) {
  const password = await hashPassword(LOCAL_PASSWORD);
  await db.transaction(async (tx) => {
    const add = async (username: string, name: string) => {
      const id = randomUUID();
      await tx.query("insert into users (id, name, email, username, display_username) values ($1, $2, $3, $4, $4)", [id, name, `${username}@accounts.invalid`, username]);
      await tx.query("insert into credentials (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [randomUUID(), id, id, password]);
      return id;
    };
    for (const [username, name, business, role, shops] of STAFF) {
      const id = await add(username, name);
      for (const shop of role === "owner" ? [null] : shops)
        await tx.query("insert into memberships (user_id, business_id, branch_id, role) values ($1, $2, $3, $4)", [id, business, shop && branch(shop), role]);
    }
    await tx.query("insert into platform_admins values ($1)", [await add("klopa.admin", "Admin Test")]);
  });
}
