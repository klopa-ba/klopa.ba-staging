/* Emails through Resend (resend.com). Without a domain of our own, Resend delivers only to the address of the Resend account.
   So on the test site every email goes to one shared inbox, and nobody else can ever get one. */

/** The sender that Resend lends to accounts without a domain. */
const FROM = "onboarding@resend.dev";

type Settings = Record<string, string | undefined>;
const value = (text: string | undefined) => (text ?? "").trim().replace(/^["']|["']$/g, "");

/** The key and the shared inbox, or null. Without them no email is sent and everything else works. */
export function emailKey(env: Settings = process.env) {
  const key = value(env.RESEND_API_KEY), inbox = value(env.EMAIL_TEST_INBOX).toLowerCase();
  return key.startsWith("re_") && /^[^\s@+]+@[^\s@]+\.[^\s@]{2,}$/.test(inbox) ? { key, inbox, from: FROM } : null;
}

/** The shared inbox, if this address belongs to it: test@example.com and test+ana@example.com arrive in the same one. Otherwise null. */
export function inboxOf(email: string, env: Settings = process.env): string | null {
  const on = emailKey(env);
  return on && email.toLowerCase().replace(/\+[^@]*(?=@)/, "") === on.inbox ? on.inbox : null;
}

/** One line for the log of Vercel. It never shows a value, because the log may be shared. */
export function emailLine(env: Settings): string {
  if (emailKey(env)) return "Emails are on. They go only to the shared test inbox.";
  if (!value(env.RESEND_API_KEY) && !value(env.EMAIL_TEST_INBOX)) return "Emails are off, because they have no key.";
  return `Emails are off: ${!value(env.RESEND_API_KEY).startsWith("re_") ? "RESEND_API_KEY is missing or does not start with re_" : "EMAIL_TEST_INBOX is missing or is not a plain email address (without +)"}.`;
}
