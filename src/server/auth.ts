import "server-only";
import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, twoFactor, username } from "better-auth/plugins";
import { CamelCasePlugin } from "kysely";
import { BRAND } from "@/config/brand";
import { CODE_ON_SCREEN } from "@/config/sign-in";
import { isLocalDb, systemDb } from "@/db";

/**
 * Sign-in with the library Better Auth: passwords, sessions and codes from an authenticator app.
 * Its web addresses (/api/auth/…) are not opened on purpose. Only our own server actions call it,
 * so nobody can register an account or change an email from outside. Customers sign in with a code for their email address (customer.ts).
 */
function create() {
  const secret = process.env.AUTH_SECRET || (isLocalDb() ? "only-for-the-local-test-database-0123456789" : "");
  if (secret.length < 32) throw new Error("AUTH_SECRET is not set or is too short.");
  return betterAuth({
    appName: BRAND.name,
    secret,
    baseURL: "http://localhost", // needed by the library, but we send no links
    telemetry: { enabled: false },
    database: { db: systemDb().withPlugin(new CamelCasePlugin()), type: "postgres" },
    user: { modelName: "users" },
    session: { modelName: "sessions", expiresIn: 60 * 60 * 24 * 30, disableSessionRefresh: true },
    account: { modelName: "credentials" },
    verification: { modelName: "verifications" },
    emailAndPassword: { enabled: true, autoSignIn: false, minPasswordLength: 10 },
    advanced: { database: { generateId: () => randomUUID() }, useSecureCookies: Boolean(process.env.VERCEL), cookiePrefix: "klopa" },
    plugins: [
      username({ minUsernameLength: 3, maxUsernameLength: 30, usernameValidator: (x) => /^[a-z0-9][a-z0-9._-]*$/.test(x) }),
      twoFactor({ issuer: BRAND.name, twoFactorTable: "twoFactors" }),
      emailOTP({
        otpLength: 6, expiresIn: 10 * 60, allowedAttempts: 5, storeOTP: "hashed",
        // Here the email goes out once a service is connected. Until then the page shows the code.
        sendVerificationOTP: async () => { if (!CODE_ON_SCREEN) throw new Error("No email service is connected."); },
      }),
      nextCookies(), // must be the last one
    ],
  });
}

const store = globalThis as unknown as { klopaAuth?: ReturnType<typeof create> };
export const auth = () => (store.klopaAuth ??= create());
