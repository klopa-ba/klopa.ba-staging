import type { Lang } from "@/i18n/texts";
import { CodePage } from "@/ui/pages";

export default async function Page({ params }: { params: Promise<{ lang: Lang }> }) {
  return <CodePage lang={(await params).lang} />;
}
