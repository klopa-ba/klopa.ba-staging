import type { Lang } from "@/i18n/texts";
import { requireOwner } from "@/server/access";
import { readLog } from "@/server/accounts";
import { LogBox } from "@/ui/pages";

export const instant = false; // private page: read fresh for each person

export default async function ActivityPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireOwner();
  return <LogBox lang={(await params).lang} lines={await readLog(me.id)} />;
}
