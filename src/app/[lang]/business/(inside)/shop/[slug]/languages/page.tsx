import { CARD_TEXTS, MENU_LANG_IDS, MENU_LANGS } from "@/core/languages";
import { fill } from "@/i18n/texts";
import { switchLanguageAction } from "@/server/actions";
import { readFunctions } from "@/server/billing";
import { readLanguages } from "@/server/languages";
import { guestLink } from "@/server/manage-shops";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { FunctionOff } from "@/ui/FunctionOff";
import { Pill, WorkTitle } from "@/ui/kit";
import { QrCard } from "@/ui/QrCard";
import { TranslateForm } from "@/ui/TranslateForm";

export const instant = false; // private page: read fresh for each person

/** The menu in German and Turkish: which languages guests can choose, the translations, and a QR code for each language. */
export default async function LanguagesPage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true);
  if (!klopa && !(await readFunctions(me.id, shop.id)).languages) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="languages" owner={role === "owner"} canAsk={!props.as} base={base} />;
  const [page, link] = await Promise.all([readLanguages(me.id, shop.id), guestLink(shop.slug)]);
  const free = MENU_LANG_IDS.filter((l) => !page.languages.includes(l));
  return (
    <>
      <WorkTitle title={t("lang.title")} sub={t("lang.sub")} />
      {page.draft && <p className="notice amber" style={{ marginBottom: 16 }}>{t("draft.editing")}</p>}
      <div className="grid-2 wide-left">
        <div className="stack">
          <section className="panel">
            <h2 style={{ marginBottom: 6 }}>{t("lang.mine")}</h2>
            {["Bosanski", "English"].map((x) => <div key={x} className="list-line"><strong className="grow">{x}</strong><Pill tone="green">{t("lang.base")}</Pill></div>)}
            {page.languages.map((l) => (
              <div key={l} className="list-line">
                <strong className="grow">{MENU_LANGS[l]}</strong><Pill tone={page.done[l] === page.total ? "green" : "amber"}>{fill(t("lang.done"), { a: page.done[l], b: page.total })}</Pill>
                <ActionButton lang={lang} action={switchLanguageAction} fields={{ branch: shop.id, lang: l, on: "false" }} label="lang.remove" about={MENU_LANGS[l]} icon="trash" small ask={{ title: fill(t("lang.removeTitle"), { n: MENU_LANGS[l] }), text: t("lang.removeText") }} />
              </div>
            ))}
            {free.length > 0 && <div className="row wrap" style={{ marginTop: 12 }}>{free.map((l) => <ActionButton key={l} lang={lang} action={switchLanguageAction} fields={{ branch: shop.id, lang: l, on: "true" }} label={`lang.add.${l}`} icon="plus" look="light small" />)}</div>}
          </section>
          <TranslateForm lang={lang} branch={shop.id} page={page} />
        </div>
        <div className="stack">
          <section className="panel stack">
            <div><h2>{t("lang.links")}</h2><p className="sm muted">{t("lang.linksText")}</p></div>
            <div>{(["en", ...page.languages] as const).map((l, i) => <details key={l} className="tr-part" open={i === 0}><summary>{CARD_TEXTS[l].name}</summary><QrCard lang={lang} shop={shop} title={CARD_TEXTS[l].title} text={CARD_TEXTS[l].text} link={`${link}?lang=${l}`} /></details>)}</div>
          </section>
        </div>
      </div>
    </>
  );
}
