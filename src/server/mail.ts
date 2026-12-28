import "server-only";
import { BRAND } from "@/config/brand";
import { emailKey } from "@/config/email";
import { allowed } from "./limits";

/* The only place that sends emails. */

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
type Mail = { subject: string; /** Paragraphs. */ text: string[]; /** Shown large, such as a code. */ big?: string };

/** Sends one email to the shared inbox. False when it did not go out: the caller decides what the person reads. */
export async function sendMail({ subject, text, big }: Mail): Promise<boolean> {
  const on = emailKey();
  // The free plan has 100 emails a day, so nobody may use them all up in a few minutes.
  if (!on || !(await allowed("mails", 15))) return false;
  const line = (p: string) => `<p style="margin:0 0 14px">${safe(p)}</p>`;
  const html = `<div style="max-width:480px;margin:0 auto;padding:24px;font:16px/1.5 Arial,sans-serif;color:#2a1a1f"><p style="margin:0 0 18px;font-size:22px;font-weight:bold;color:#cf3a1f">${safe(BRAND.name)}</p>${big ? line(text[0]) + `<p style="margin:0 0 14px;font-size:32px;font-weight:bold;letter-spacing:6px">${safe(big)}</p>` + text.slice(1).map(line).join("") : text.map(line).join("")}</div>`;
  try {
    const answer = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${on.key}`, "Content-Type": "application/json", "User-Agent": "klopa/1.0" },
      body: JSON.stringify({ from: `${BRAND.name} test <${on.from}>`, to: [on.inbox], subject, html, text: (big ? [text[0], big, ...text.slice(1)] : text).join("\n\n") }),
    });
    if (answer.ok) return true;
    const why = ((await answer.json().catch(() => ({}))) as { name?: unknown }).name;
    console.error(`An email was not sent. Resend answered ${answer.status} ${String(why ?? "")}`); // never the text, the address or the key
  } catch (error) {
    console.error(`An email was not sent: ${(error as Error).name}`);
  }
  return false;
}
