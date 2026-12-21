import Link from "next/link";
import { formatMoney, plain } from "@/core/menu";
import { deleteCategoryAction, deleteDishAction, discardDraftAction, moveCategoryAction, publishDraftAction, restoreMenuAction, saveCategoryAction, setAvailableAction, startDraftAction } from "@/server/actions";
import { getEditedMenu, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

/** The owner and manager edit the menu. Everybody else only marks what is sold out. */
export default async function MenuPage(props: ShopProps & { searchParams: Promise<{ q?: string | string[] }> }) {
  const { me, lang, t, shop, manages } = await openShop(props), { q } = await props.searchParams, find = typeof q === "string" ? q.trim() : "";
  const { draft, previous, menu: all } = manages ? await getEditedMenu(me.id, shop.id) : { draft: false, previous: null, menu: await getMenu(me.id, shop.id) };
  const menu = !find ? all : all.map((c) => ({ ...c, dishes: c.dishes.filter((d) => plain(`${d.name_bs} ${d.name_en}`).includes(plain(find))) })).filter((c) => c.dishes.length);
  const here = `/shop/${shop.slug}/menu`, branch = <input type="hidden" name="branch" value={shop.id} />;
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages={manages} active="/menu" />
      <div className="row">
        <h1>{t("shop.menu")}</h1>
        {manages && (
          <div className="row">
            <a className="button quiet" href="#new-category">+ {t("menu.newCategory")}</a>
            {all.length > 0 && <Link className="button" href={`${here}/new`}>+ {t("menu.newDish")}</Link>}
          </div>
        )}
      </div>
      {manages && (draft ? (
        <section className="box draft">
          <h2>{t("draft.title")}</h2>
          <p>{t("draft.editing")}</p>
          <div className="row">
            <Link className="button quiet" href={`${here}/preview`}>{t("draft.preview")}</Link>
            <ActionForm lang={lang} action={publishDraftAction} button="draft.publish" ask={t("draft.publishAsk")} silent>{branch}</ActionForm>
            <ActionForm lang={lang} action={discardDraftAction} button="draft.discard" ask={t("draft.discardAsk")} quiet silent>{branch}</ActionForm>
          </div>
        </section>
      ) : (
        <div className="row">
          <p className="muted">{t("menu.text")}</p>
          {all.length > 0 && <ActionForm lang={lang} action={startDraftAction} button="draft.start" quiet silent>{branch}</ActionForm>}
          {previous && <ActionForm lang={lang} action={restoreMenuAction} button="draft.restore" ask={t("draft.restoreAsk")} quiet silent>{branch}</ActionForm>}
        </div>
      ))}
      {!all.length && <p className="box">{t("menu.none")}</p>}
      {all.length > 0 && (
        <form className="row" role="search">
          <label className="field"><span>{t("menu.search")}</span><input type="search" name="q" defaultValue={find} /></label>
          <button className="button quiet">{t("admin.show")}</button>
        </form>
      )}
      {all.length > 0 && !menu.length && <p className="muted">{t("menu.nothing")}</p>}
      {menu.map((c, i) => (
        <section key={c.id} className="box">
          <div className="row">
            <h2>{lang === "en" ? c.name_en || c.name_bs : c.name_bs}</h2>
            {manages && <Link className="button quiet" href={`${here}/new?category=${c.id}`}>+ {t("menu.newDish")}</Link>}
          </div>
          <ul className="rows">
            {c.dishes.map((d) => (
              <li key={d.id}>
                <div>
                  {manages ? <Link className="link" href={`${here}/${d.id}`}>{lang === "en" ? d.name_en || d.name_bs : d.name_bs}</Link> : lang === "en" ? d.name_en || d.name_bs : d.name_bs}
                  {!d.available && <> · <strong>{t("menu.sold")}</strong></>}
                </div>
                <span className="price">{d.old_price && <s>{formatMoney(d.old_price)}</s>} {formatMoney(d.price)}</span>
                {/* "Sold out" is about today, so it is never part of a draft. A dish that is new in the draft cannot be sold out yet. */}
                {draft && !d.original_id ? <span className="muted">{t("draft.new")}</span> : (
                  <ActionForm lang={lang} action={setAvailableAction} button={d.available ? "menu.setSold" : "menu.setAvailable"} quiet silent>
                    <input type="hidden" name="id" value={d.original_id ?? d.id} />
                    <input type="hidden" name="available" value={String(!d.available)} />
                  </ActionForm>
                )}
                {manages && (
                  <>
                    <Link className="button quiet" href={`${here}/${d.id}`}>{t("menu.editDish")}</Link>
                    <ActionForm lang={lang} action={deleteDishAction} button="menu.deleteDish" ask={`${d.name_bs}: ${t(draft ? "draft.deleteAsk" : "menu.deleteAsk")}`} quiet silent>
                      {branch}<input type="hidden" name="id" value={d.id} /><input type="hidden" name="slug" value={shop.slug} /><input type="hidden" name="back" value="menu" />
                    </ActionForm>
                  </>
                )}
              </li>
            ))}
          </ul>
          {manages && !find && (
            <details>
              <summary>{t("menu.editCategory")}</summary>
              <div>
                <ActionForm lang={lang} action={saveCategoryAction} button="shop.save" keep>
                  {branch}<input type="hidden" name="id" value={c.id} />
                  <Field label={t("menu.nameBs")} name="name" defaultValue={c.name_bs} minLength={2} maxLength={60} />
                  <Field label={t("menu.nameEn")} name="name_en" defaultValue={c.name_en} maxLength={60} required={false} />
                </ActionForm>
                <div className="row">
                  {([[-1, "menu.up", i > 0], [1, "menu.down", i < menu.length - 1]] as const).map(([step, button, possible]) => possible && (
                    <ActionForm key={step} lang={lang} action={moveCategoryAction} button={button} quiet silent>
                      {branch}<input type="hidden" name="id" value={c.id} /><input type="hidden" name="step" value={step} />
                    </ActionForm>
                  ))}
                  {!c.dishes.length && (
                    <ActionForm lang={lang} action={deleteCategoryAction} button="menu.deleteCategory" quiet>
                      {branch}<input type="hidden" name="id" value={c.id} />
                    </ActionForm>
                  )}
                </div>
              </div>
            </details>
          )}
        </section>
      ))}
      {manages && !find && (
        <section id="new-category" className="box">
          <h2>{t("menu.newCategory")}</h2>
          <ActionForm lang={lang} action={saveCategoryAction} button="menu.addCategory">
            {branch}
            <Field label={t("menu.nameBs")} name="name" minLength={2} maxLength={60} />
            <Field label={t("menu.nameEn")} name="name_en" maxLength={60} required={false} />
          </ActionForm>
        </section>
      )}
    </>
  );
}
