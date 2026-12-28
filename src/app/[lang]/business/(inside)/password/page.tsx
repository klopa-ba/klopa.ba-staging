import type { Lang } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { myPasswordEmail } from "@/server/password";
import { PasswordBox } from "@/ui/pages";
import { PasswordEmail } from "@/ui/PasswordForms";

export const instant = false; // private page: read fresh for each person

export default async function PasswordPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireMember(), { lang } = await params;
  return <><PasswordBox lang={lang} /><PasswordEmail lang={lang} email={await myPasswordEmail(me.id)} /></>;
}
