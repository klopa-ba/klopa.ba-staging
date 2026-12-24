import { translator, type Lang } from "@/i18n/texts";
import { Segment } from "./Segment";

/** The list of shops, or the same shops by business. */
export const ShopsView = ({ lang, chosen }: { lang: Lang; chosen: "shops" | "companies" }) =>
  <Segment label={translator(lang)("shops.objects")} chosen={chosen} options={[{ id: "shops", text: translator(lang)("firm.list"), href: "/shops" }, { id: "companies", text: translator(lang)("firm.grouped"), href: "/companies" }]} />;
