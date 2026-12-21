import type { Lang } from "@/i18n/texts";
import { requireOwner } from "@/server/access";
import { listAccounts } from "@/server/accounts";
import { listMyShops } from "@/server/my-shops";
import { Accounts } from "@/ui/Accounts";

export const instant = false; // private page: read fresh for each person

export default async function AccountsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireOwner(), { lang } = await params, [shops, accounts] = await Promise.all([listMyShops(me.id), listAccounts(me.id)]);
  return <Accounts lang={lang} shops={shops.map(({ id, name }) => ({ id, name }))} accounts={accounts} />;
}
