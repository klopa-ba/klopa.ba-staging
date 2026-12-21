import { photoUrl } from "@/core/photo";

export const Photo = ({ id, size, alt, className }: { id: string; size: "small" | "large"; alt: string; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- already made small when it was uploaded
  <img className={className} src={photoUrl(id, size)} alt={alt} loading={size === "small" ? "lazy" : "eager"} decoding="async" />
);
