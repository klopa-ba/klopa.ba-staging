import QRCode from "qrcode";
import { translator, type Lang } from "@/i18n/texts";
import { CardButtons } from "./CardButtons";
import { Logo } from "./kit";

/** Printable card that opens a link on a guest's phone. */
export async function QrCard({ lang, shop, title, text, link }: { lang: Lang; shop: { name: string; color: string }; title: string; text: string; link: string }) {
  const picture = await QRCode.toDataURL(link, { width: 1200, margin: 2 });
  return (
    <>
      {link.includes("//localhost") && <p className="notice red">{translator(lang)("qr.local")}</p>}
      <div className="card-box">
        <div className="qr-card" style={{ "--card": shop.color } as React.CSSProperties}>
          <header><strong>{shop.name}</strong></header>
          {/* eslint-disable-next-line @next/next/no-img-element -- made here, needs no optimisation */}
          <img className="qr" src={picture} alt={`QR: ${link}`} width={260} height={260} />
          <b className="link-title">{title}</b><p>{text}</p><Logo />
        </div>
        <CardButtons lang={lang} link={link} picture={picture} />
      </div>
      <a className="link" href={link} style={{ overflowWrap: "anywhere" }}>{link}</a>
    </>
  );
}
