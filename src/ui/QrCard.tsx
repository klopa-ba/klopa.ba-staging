import QRCode from "qrcode";
import { translator, type Lang } from "@/i18n/texts";
import { PrintButton } from "./PrintButton";

/** Printable card that opens the shop on a guest's phone. */
export async function QrCard({ lang, name, link }: { lang: Lang; name: string; link: string }) {
  const t = translator(lang), picture = await QRCode.toDataURL(link, { width: 1200, margin: 2 });
  return (
    <div className="box narrow">
      <div className="print-card">
        <h2>{name}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element -- made here, needs no optimisation */}
        <img src={picture} alt={`QR: ${link}`} width={260} height={260} />
        <p>{t("qr.scan")}</p>
      </div>
      <p className="key"><a className="link" href={link}>{link}</a></p>
      <p><a className="link" href={picture} download={`${link.split("/").pop()}-qr.png`}>{t("qr.download")}</a></p>
      <PrintButton text={t("qr.print")} />
    </div>
  );
}
