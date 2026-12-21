import { art, ICONS } from "./prototype/art";

export type IconName = keyof typeof ICONS;

/* The drawings are our own fixed text, never something that a person wrote, so they may go into the page as they are. */

export const Icon = ({ name, fill }: { name: IconName; fill?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
);

/** A drawing of food, such as "pizza" or "pizza:ham". */
export const Art = ({ spec }: { spec: string }) => (
  <svg className="art" viewBox="0 0 120 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art(spec).replace(/^<svg[^>]*>|<\/svg>$/g, "") }} />
);
