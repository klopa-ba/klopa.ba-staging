import "server-only";
import { BRAND } from "@/config/brand";
import { emailKey, inboxOf } from "@/config/email";
import { allowed } from "./limits";

/* The only place that sends emails. */

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
type Mail = { /** Each use is counted apart, so a newsletter never stops a receipt, and news never stop a code. */ use: "codes" | "news" | "newsletter"; /** The guest. On the test site it arrives in the shared inbox. */ to: string; subject: string; /** Paragraphs. */ text: string[]; /** Shown large, such as a code. */ big?: string; /** What was ordered: a name and an amount in each line. The last one is the sum. */ bill?: [string, string][]; /** Small, below the bill. */ after?: string[]; link?: { text: string; href: string };
  /** The end of a newsletter: why it came and how to stop it. `post` is for the own button of the mail program. */ quit?: { why: string; text: string; href: string; post: string };
  /** The same name within a day never sends twice. */ once?: string };
/** So many in 10 minutes. */
const MOST = { codes: 15, news: 15, newsletter: 60 };

/** Sends one email to the shared inbox. False when it did not go out: the caller decides what the person reads. */
export async function sendMail({ use, to, subject, text, big, bill = [], after = [], link, quit, once }: Mail): Promise<boolean> {
  const on = emailKey();
  // The free plan has 100 emails a day, so nobody may use them all up in a few minutes.
  const inbox = inboxOf(to);
  if (!on || !inbox || !(await allowed(`mails:${use}`, MOST[use]))) return false;
  const line = (p: string) => `<p style="margin:0 0 14px">${safe(p).replace(/\r?\n/g, "<br>")}</p>`;
  const rows = bill.length ? `<table style="width:100%;margin:0 0 14px;border-collapse:collapse;font:16px/1.5 Arial,sans-serif">${bill.map(([name, sum], i) => { const look = `padding:8px 0;border-top:1px solid #e5dcd8;vertical-align:top${i === bill.length - 1 ? ";font-weight:bold" : ""}`; return `<tr><td style="${look}">${safe(name)}</td><td style="${look};text-align:right;white-space:nowrap">${safe(sum)}</td></tr>`; }).join("")}</table>` : "";
  const html = `<div style="max-width:480px;margin:0 auto;padding:24px;font:16px/1.5 Arial,sans-serif;color:#2a1a1f"><p style="margin:0 0 18px;font-size:22px;font-weight:bold;color:#cf3a1f">${safe(BRAND.name)}</p>${big ? line(text[0]) + `<p style="margin:0 0 14px;font-size:32px;font-weight:bold;letter-spacing:6px">${safe(big)}</p>` + text.slice(1).map(line).join("") : text.map(line).join("")}${rows}${after.map((p) => `<p style="margin:0 0 6px;font-size:13px;color:#6b5a60">${safe(p)}</p>`).join("")}${link ? `<p style="margin:20px 0 0"><a href="${safe(link.href)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#cf3a1f;color:#fff;text-decoration:none;font-weight:bold">${safe(link.text)}</a></p>` : ""}${quit ? `<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #e5dcd8;font-size:13px;color:#6b5a60">${safe(quit.why)} <a href="${safe(quit.href)}" style="color:#6b5a60">${safe(quit.text)}</a></p>` : ""}</div>`;
  try {
    const answer = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${on.key}`, "Content-Type": "application/json", "User-Agent": "klopa/1.0", ...(once ? { "Idempotency-Key": once } : {}) },
      body: JSON.stringify({ from: `${BRAND.name} test <${on.from}>`, to: [inbox], subject, html, ...(quit ? { headers: { "List-Unsubscribe": `<${quit.post}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}), text: [...(big ? [text[0], big, ...text.slice(1)] : text), ...(bill.length ? [bill.map((x) => x.join(": ")).join("\n")] : []), ...after, ...(link ? [`${link.text}: ${link.href}`] : []), ...(quit ? [`${quit.why} ${quit.text}: ${quit.href}`] : [])].join("\n\n") }),
    });
    if (answer.ok) return true;
    const why = ((await answer.json().catch(() => ({}))) as { name?: unknown }).name;
    console.error(`An email was not sent. Resend answered ${answer.status} ${String(why ?? "")}`); // never the text, the address or the key
  } catch (error) {
    console.error(`An email was not sent: ${(error as Error).name}`);
  }
  return false;
}
