import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { deleteCategoryAction, moveCategoryAction, saveCategoryAction, setAvailableAction } from "@/server/actions";
import { getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

/** The owner and manager edit the menu. Everybody else only marks what is sold out. */
export default async function MenuPage(props: ShopProps) {
  const { me, lang, t, shop, manages } = await openShop(props), menu = await getMenu(me.id, shop.id);
  const here = `/shop/${shop.slug}/menu`, branch = <input type="hidden" name="branch" value={shop.id} />;
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages={manages} active="/menu" />
      <h1>{t("shop.menu")}</h1>
      {manages && <p className="muted">{t("menu.text")}</p>}
      {!menu.length && <p className="box">{t("menu.none")}</p>}
      {menu.map((c, i) => (
        <section key={c.id} className="box">
          <div className="row">
            <h2>{lang === "en" ? c.name_en || c.name_bs : c.name_bs}</h2>
            {manages && <Link className="link" href={`${here}/new?category=${c.id}`}>{t("menu.newDish")}</Link>}
          </div>
          <ul className="rows">
            {c.dishes.map((d) => (
              <li key={d.id}>
                <div>
                  {manages ? <Link className="link" href={`${here}/${d.id}`}>{lang === "en" ? d.name_en || d.name_bs : d.name_bs}</Link> : lang === "en" ? d.name_en || d.name_bs : d.name_bs}
                  {!d.available && <> · <strong>{t("menu.sold")}</strong></>}
                </div>
                <span className="price">{formatMoney(d.price)}</span>
                <ActionForm lang={lang} action={setAvailableAction} button={d.available ? "menu.setSold" : "menu.setAvailable"} quiet silent>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="available" value={String(!d.available)} />
                </ActionForm>
              </li>
            ))}
          </ul>
          {manages && (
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
      {manages && (
        <section className="box">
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
