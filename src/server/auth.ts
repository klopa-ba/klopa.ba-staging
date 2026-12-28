import "server-only";
import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, twoFactor, username } from "better-auth/plugins";
import { CamelCasePlugin } from "kysely";
import { BRAND } from "@/config/brand";
import { googleKey } from "@/config/google";
import { isLocalDb, systemDb } from "@/db";
import { isStaff } from "./account-kind";

/**
 * Sign-in with the library Better Auth: passwords, sessions and codes from an authenticator app.
 * Its web addresses (/api/auth/…) are not opened on purpose, except the one where Google sends customers back (google.ts).
 * Only our own server actions call it, so nobody can register an account or change an email from outside.
 * Customers sign in with a code for their email address (customer.ts), a password that they chose (password.ts) or Google. Shops and Admin use a username and password.
 */
function create() {
  const secret = process.env.AUTH_SECRET || (isLocalDb() ? "only-for-the-local-test-database-0123456789" : "");
  if (secret.length < 32) throw new Error("AUTH_SECRET is not set or is too short.");
  const google = googleKey();
  return betterAuth({
    appName: BRAND.name,
    secret,
    baseURL: "http://localhost", // needed by the library, but we send no links
    telemetry: { enabled: false },
    database: { db: systemDb().withPlugin(new CamelCasePlugin()), type: "postgres" },
    user: {
      modelName: "users",
      /** Who may enter with Google. Asked before every sign-in, before a new account and before an old account gets Google. */
      validateUserInfo: async ({ user, source }) => {
        if (source.method !== "oauth") return;
        if (source.oauth?.profile?.email_verified !== true) return { error: "email_not_verified" };
        if (await isStaff(String(user.email).toLowerCase(), user.id ? String(user.id) : undefined)) return { error: "staff" };
      },
    },
    session: { modelName: "sessions", expiresIn: 60 * 60 * 24 * 30, disableSessionRefresh: true },
    account: { modelName: "credentials", updateAccountOnSignIn: false },
    socialProviders: google ? { google: { clientId: google.id, clientSecret: google.secret, redirectURI: google.back, prompt: "select_account", mapProfileToUser: (p) => ({ name: (p.name ?? "").slice(0, 60), image: undefined }) } } : {},
    databaseHooks: { account: { create: {
      before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }), // we only need to know who it is, so no key to the Google account is kept
      // Somebody else may have opened this account with a code from the screen before. Now only the owner of the Google account stays signed in.
      // For the same reason a password from before ends: from now on only Google opens the account.
      after: async (account) => {
        if (account.providerId !== "google") return;
        await systemDb().deleteFrom("credentials").where("user_id", "=", account.userId).where("provider_id", "=", "credential").execute();
        await systemDb().deleteFrom("sessions").where("user_id", "=", account.userId).execute();
      },
    } } },
    rateLimit: { enabled: false }, // we count tries ourselves (limits.ts)
    verification: { modelName: "verifications" },
    emailAndPassword: { enabled: true, autoSignIn: false, minPasswordLength: 10 },
    advanced: { database: { generateId: () => randomUUID() }, useSecureCookies: Boolean(process.env.VERCEL), cookiePrefix: "klopa" },
    plugins: [
      username({ minUsernameLength: 3, maxUsernameLength: 30, usernameValidator: (x) => /^[a-z0-9][a-z0-9._-]*$/.test(x) }),
      twoFactor({ issuer: BRAND.name, twoFactorTable: "twoFactors" }),
      emailOTP({
        otpLength: 6, expiresIn: 10 * 60, allowedAttempts: 5, storeOTP: "hashed",
        // Not used: customer.ts asks only for the code, and then sends it (mail.ts) or shows it.
        sendVerificationOTP: async () => { throw new Error("Codes are sent by customer.ts."); },
      }),
      nextCookies(), // must be the last one
    ],
  });
}

const store = globalThis as unknown as { klopaAuth?: ReturnType<typeof create> };
export const auth = () => (store.klopaAuth ??= create());
