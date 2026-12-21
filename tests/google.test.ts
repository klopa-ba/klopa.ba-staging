import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { googleKey, googleLine } from "@/config/google";
import { googleStart } from "@/core/customer";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* "Continue with Google" with the real server code. Only Google itself is imitated: it answers with the person in `person`. */
const jar = new Map<string, string>();
let host = "localhost:3000";
const cookieHeader = () => new Headers({ host, cookie: [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") });
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => cookieHeader(),
  cookies: async () => ({ getAll: () => [...jar].map(([name, value]) => ({ name, value })), get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => (value ? jar.set(name, value) : jar.delete(name)), delete: (name: string) => jar.delete(name) }),
}));
const { startGoogle } = await import("@/server/google"), { GET } = await import("@/app/api/auth/callback/google/route"), account = await import("@/server/customer"), { getCustomer } = await import("@/server/access"), { Refused } = await import("@/server/accounts"), { usesGoogle } = await import("@/server/account-kind");

const ANA = "00000000-0000-4000-8000-0000000a0001", KEY = { GOOGLE_CLIENT_ID: "123-test.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "only-for-this-test", WEB_URL: "https://klopa.example/" };
type Person = { sub: string; email: string; name?: string; email_verified?: boolean; picture?: string };
let db: PGlite, empty: Blob, person: Person, sent: URLSearchParams[];
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true); insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  host = "localhost:3000";
  sent = [];
  person = { sub: "1001", email: "Novi@Example.com", name: "Novi Kupac", email_verified: true, picture: "https://pictures.example/1.jpg" };
  for (const [k, v] of Object.entries(KEY)) vi.stubEnv(k, v);
  db = await PGlite.create({ loadDataDir: empty });
  const store = globalThis as Record<string, unknown>;
  store.klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  delete store.klopaAuth;
  const part = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
  vi.stubGlobal("fetch", async (url: string | URL | Request, options?: RequestInit) => {
    if (String(url instanceof Request ? url.url : url) !== "https://oauth2.googleapis.com/token") throw new Error("Unexpected address.");
    sent.push(new URLSearchParams(String(options?.body)));
    return Response.json({ access_token: "access-secret", refresh_token: "refresh-secret", expires_in: 3600, scope: "openid email profile", token_type: "Bearer", id_token: `${part({ alg: "RS256" })}.${part({ iss: "https://accounts.google.com", aud: KEY.GOOGLE_CLIENT_ID, ...person })}.x` });
  });
}, 30_000);
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

/** The browser keeps the cookies of the answer. */
const back = async (query: string) => {
  const answer = await GET(new Request(`https://klopa.example/api/auth/callback/google?${query}`, { headers: cookieHeader() }));
  for (const c of answer.headers.getSetCookie()) {
    const [pair] = c.split(";"), cut = pair.indexOf("="), value = decodeURIComponent(pair.slice(cut + 1));
    if (value) jar.set(pair.slice(0, cut), value); else jar.delete(pair.slice(0, cut));
  }
  return answer.headers.get("location");
};
const start = async (page = "/cart?shop=pizzeria-roma") => new URL(await startGoogle(page));
const signIn = async (page?: string) => back(`code=abc&state=${(await start(page)).searchParams.get("state")}`);
const count = async (table: string, where = "true") => (await db.query<{ n: number }>(`select count(*)::int as n from ${table} where ${where}`)).rows[0].n;

describe("sign-in with Google", () => {
  test("goes to Google with the address that is written there", async () => {
    const url = await start();
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("redirect_uri")).toBe("https://klopa.example/api/auth/callback/google");
    expect(url.searchParams.get("scope")!.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(url.searchParams.get("prompt")).toBe("select_account");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.href).not.toContain(KEY.GOOGLE_CLIENT_SECRET);
  });
  test("a new customer comes back to the same page and only the phone is missing", async () => {
    expect(await signIn()).toBe("/cart?shop=pizzeria-roma&google=ok");
    expect(sent[0].get("redirect_uri")).toBe("https://klopa.example/api/auth/callback/google");
    const me = (await getCustomer())!;
    expect(me).toMatchObject({ email: "novi@example.com", ready: false, half: { email: "novi@example.com", name: "Novi Kupac" } });
    await account.saveFirstDetails(me.id, { name: "Novi Kupac", phone: "061 555 009", offers: false });
    expect(await getCustomer()).toMatchObject({ ready: true, half: undefined });
    jar.clear();
    expect(await signIn("/profile")).toBe("/profile?google=ok"); // the second time it is the same account
    expect((await getCustomer())!.id).toBe(me.id);
    expect(await count("credentials", "provider_id = 'google'")).toBe(1);
  });
  test("no key to the Google account and no picture is kept", async () => {
    await signIn();
    await signIn();
    expect((await db.query("select access_token, refresh_token, id_token from credentials where provider_id = 'google'")).rows).toEqual([{ access_token: null, refresh_token: null, id_token: null }]);
    expect(await count("users", "image is not null")).toBe(0);
  });
  test("an old account gets Google, everybody else is signed out, and the code no longer opens it", async () => {
    const old = (await account.askForCode("ana@example.com"))!;
    await account.signInWithCode({ email: "ana@example.com", code: old });
    const stranger = new Map(jar), waiting = (await account.askForCode("ana@example.com"))!;
    jar.clear();
    person = { sub: "2002", email: "ana@example.com", name: "Google Ana", email_verified: true };
    expect(await signIn()).toContain("google=ok");
    expect(await getCustomer()).toMatchObject({ id: ANA, ready: true, name: "Ana Test", phone: "061 555 001" }); // the name in the profile stays
    expect(await usesGoogle("ana@example.com")).toBe(true);
    expect(await count("sessions", `user_id = '${ANA}'`)).toBe(1);
    jar.clear();
    for (const [k, v] of stranger) jar.set(k, v);
    expect(await getCustomer()).toBeNull();
    await expect(account.askForCode("ana@example.com")).rejects.toEqual(new Refused("login.useGoogle"));
    await expect(account.signInWithCode({ email: "ana@example.com", code: waiting })).rejects.toEqual(new Refused("login.useGoogle"));
  });
  test("signing in again does not sign out the other device", async () => {
    await signIn();
    jar.clear();
    await signIn();
    expect(await count("sessions")).toBe(2);
  });
  test("accounts of shops and Admin, and accounts that are turned off, stay closed", async () => {
    await db.exec(`update users set email = username || '@example.com', email_verified = true where username in ('klopa.admin', 'roma.vlasnik', 'roma.konobar'); update users set disabled = true where id = '${ANA}'`);
    for (const [i, email] of ["klopa.admin@example.com", "roma.vlasnik@example.com", "roma.konobar@example.com", "ana@example.com"].entries()) {
      person = { sub: `30${i}`, email, email_verified: true };
      expect(await signIn()).toBe("/cart?shop=pizzeria-roma&google=staff");
    }
    expect([await count("sessions"), await count("credentials", "provider_id = 'google'")]).toEqual([0, 0]);
  });
  test("a customer who later works in a shop, or is turned off, cannot come in with Google", async () => {
    await signIn();
    await db.exec("delete from sessions; update users set disabled = true where email = 'novi@example.com'");
    person.email = "drugi@example.com"; // also when the email at Google has changed
    expect(await signIn()).toContain("google=staff");
    expect(await count("sessions")).toBe(0);
  });
  test("an email that Google did not check is refused", async () => {
    for (const email_verified of [false, undefined]) {
      person = { sub: "4004", email: "ana@example.com", email_verified };
      expect(await signIn()).toContain("google=failed");
    }
    expect([await count("sessions"), await count("credentials", "provider_id = 'google'")]).toEqual([0, 0]);
  });
  test("cancel, a foreign link, another browser and a used link do not sign in", async () => {
    let state = (await start()).searchParams.get("state");
    expect(await back(`error=access_denied&state=${state}`)).toBe("/cart?shop=pizzeria-roma");
    expect(await back("code=abc&state=made-up")).toBe("/profile?google=failed");
    expect(await back("code=abc")).toBe("/profile?google=failed");
    expect(await back("")).toBe("/profile?google=failed");
    state = (await start()).searchParams.get("state");
    jar.clear(); // a link that was started in another browser
    expect(await back(`code=abc&state=${state}`)).toContain("google=failed");
    expect(await count("sessions")).toBe(0);
    state = (await start()).searchParams.get("state");
    expect(await back(`code=abc&state=${state}`)).toContain("google=ok");
    expect(await back(`code=abc&state=${state}`)).toContain("google=failed");
    expect(await count("sessions")).toBe(1);
  });
  test("only on the guest website, and only with a key", async () => {
    host = "business.localhost:3000";
    expect((await GET(new Request("http://x/api/auth/callback/google?code=1&state=2", { headers: { host } }))).status).toBe(404);
    host = "localhost:3000";
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    await expect(startGoogle("/")).rejects.toEqual(new Refused("login.googleFailed"));
    expect(await back("code=abc&state=x")).toBe("/profile?google=failed");
  });
  test("nobody can start it without end", async () => {
    for (let i = 0; i < 30; i++) await start();
    await expect(startGoogle("/")).rejects.toEqual(new Refused("error.tooMany"));
  });
});

describe("settings and addresses", () => {
  test("goes back only to a page of this website", () => {
    const to = (back: string) => googleStart.parse({ back }).back;
    expect(to("/cart?shop=roma&google=failed")).toBe("/cart?shop=roma");
    expect(to("/")).toBe("/");
    for (const bad of ["//other.example/x", "/\\other.example", "https://other.example", "javascript:alert(1)", "/api/v1/me", "/.//other.example", "", "x"]) expect(to(bad)).toBe("/profile");
  });
  test("the key", () => {
    expect(googleKey(KEY)!.back).toBe("https://klopa.example/api/auth/callback/google");
    expect(googleKey({ ...KEY, WEB_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "klopa.vercel.app" })!.back).toBe("https://klopa.vercel.app/api/auth/callback/google");
    expect(googleKey({ ...KEY, WEB_URL: undefined })!.back).toBe("http://localhost:3000/api/auth/callback/google");
    expect(googleKey({ ...KEY, GOOGLE_CLIENT_ID: ` "${KEY.GOOGLE_CLIENT_ID}" ` })!.id).toBe(KEY.GOOGLE_CLIENT_ID);
    for (const wrong of [{}, { ...KEY, GOOGLE_CLIENT_ID: "" }, { ...KEY, GOOGLE_CLIENT_SECRET: " " }, { ...KEY, GOOGLE_CLIENT_ID: "swapped", GOOGLE_CLIENT_SECRET: KEY.GOOGLE_CLIENT_ID }]) expect(googleKey(wrong)).toBeNull();
  });
  test("the log says what is missing and shows no value", () => {
    expect(googleLine({})).toContain("no key");
    expect(googleLine({ GOOGLE_CLIENT_ID: KEY.GOOGLE_CLIENT_ID })).toContain("GOOGLE_CLIENT_SECRET is missing");
    const swapped = googleLine({ GOOGLE_CLIENT_ID: "tajna-vrijednost", GOOGLE_CLIENT_SECRET: "x" });
    expect(swapped).toContain("GOOGLE_CLIENT_ID");
    expect(swapped).not.toContain("tajna");
    expect(googleLine(KEY)).toContain("https://klopa.example/api/auth/callback/google");
    expect(googleLine(KEY)).not.toContain(KEY.GOOGLE_CLIENT_SECRET);
  });
});
