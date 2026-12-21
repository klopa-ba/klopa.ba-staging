import Link from "next/link";
import { plain } from "@/core/menu";
import { STATUSES } from "@/core/shop";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { listMyShops } from "@/server/my-shops";
import { ShopCard } from "@/ui/ShopCard";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), t = translator((await params).lang), { q, status } = await searchParams;
  const find = typeof q === "string" ? q : "";
  const shops = (await listMyShops(me.id)).filter((s) => (!status || s.status === status) && plain(`${s.name} ${s.business} ${s.city}`).includes(plain(find.trim())));
  return (
    <>
      {!me.protected && <p className="message error">{t("protect.title")}: <Link href="/protect" className="link">{t("protect.start")}</Link></p>}
      <div className="row"><h1>{t("shops.all")}</h1><Link href="/new" className="button">{t("admin.add")}</Link></div>
      <form className="row" role="search">
        <label className="field"><span>{t("admin.search")}</span><input type="search" name="q" defaultValue={find} /></label>
        <label className="field">
          <span>{t("admin.filter")}</span>
          <select name="status" defaultValue={typeof status === "string" ? status : ""}>
            <option value="">{t("admin.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </label>
        <button className="button quiet">{t("admin.show")}</button>
      </form>
      {!shops.length && <p className="muted">{t("shops.none")}</p>}
      <ul className="cards">
        {shops.map((s) => (
          <ShopCard key={s.id} shop={s} href={`/shop/${s.slug}`}>
            <p>{t("admin.business")}: {s.business}</p>
            <ul className="pills">
              <li className={s.status === "active" ? undefined : "warn"}>{t(`status.${s.status}` as TextKey)}</li>
              {!s.listed && <li className="warn">{t("shops.link")}</li>}
            </ul>
          </ShopCard>
        ))}
      </ul>
    </>
  );
}
