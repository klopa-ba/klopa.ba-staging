"use client";
import { translator, type Lang } from "@/i18n/texts";
import { CopyLink } from "./CopyLink";
import { Icon } from "./Icon";

/** Prints four equal cards on one sheet, copies the link or saves the picture. */
export function CardButtons({ lang, link, picture }: { lang: Lang; link: string; picture: string }) {
  const t = translator(lang);
  function print(button: HTMLElement) {
    const card = button.closest(".card-box")!.querySelector(".qr-card")!, page = document.createElement("div"), sheet = document.createElement("div");
    page.className = "print-receipt page";
    sheet.className = "card-sheet";
    for (let i = 0; i < 4; i++) sheet.append(card.cloneNode(true));
    page.append(sheet);
    document.body.append(page);
    document.body.classList.add("printing");
    window.print();
    document.body.classList.remove("printing");
    page.remove();
  }
  return (
    <div className="row wrap">
      <button type="button" className="btn light small" onClick={(e) => print(e.currentTarget)}><Icon name="printer" />{t("qr.print")}</button>
      <CopyLink lang={lang} link={link} text={t("qr.copy")} look="btn light small" />
      <a className="btn light small" href={picture} download="klopa-qr.png"><Icon name="download" />{t("qr.download")}</a>
    </div>
  );
}
