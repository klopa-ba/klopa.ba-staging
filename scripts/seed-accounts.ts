import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { together, type Db } from "./local-db";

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

async function addUser(db: Db, username: string, name: string, hash: string) {
  const id = randomUUID();
  await db.query("insert into users (id, name, email, username, display_username) values ($1, $2, $3, $4, $4)", [id, name, `${username}@accounts.invalid`, username]);
  await db.query("insert into credentials (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [randomUUID(), id, id, hash]);
  return id;
}

/** 10 invented staff accounts. */
export async function seedStaff(db: Db, password: string) {
  const hash = await hashPassword(password);
  for (const [username, name, business, role, shops] of STAFF) {
    const id = await addUser(db, username, name, hash);
    for (const shop of role === "owner" ? [null] : shops)
      await db.query("insert into memberships (user_id, business_id, branch_id, role) values ($1, $2, $3, $4)", [id, business, shop && branch(shop), role]);
  }
}

export async function addAdmin(db: Db, username: string, name: string, password: string) {
  await db.query("insert into platform_admins values ($1)", [await addUser(db, username, name, await hashPassword(password))]);
}

/** Everybody for our own computers and the tests. */
export const seedAccounts = (db: Db) =>
  together(db, async () => {
    await seedStaff(db, LOCAL_PASSWORD);
    await addAdmin(db, "klopa.admin", "Admin Test", LOCAL_PASSWORD);
  });
