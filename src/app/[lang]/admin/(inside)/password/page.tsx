import type { Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { PasswordBox } from "@/ui/pages";

export const instant = false; // private page: read fresh for each person

export default async function PasswordPage({ params }: { params: Promise<{ lang: Lang }> }) {
  await requireAdmin();
  return <PasswordBox lang={(await params).lang} />;
}
