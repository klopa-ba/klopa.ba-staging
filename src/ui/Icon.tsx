import { art, ICONS as COPIED } from "./prototype/art";

/** The drawings of the prototype, and our own ones that it does not have. */
const ICONS = { ...COPIED, bulb: '<path d="M9 17.500h6M10 20.500h4M8.800 14.700a6.200 6.200 0 1 1 6.400 0c-.5.400-.7.900-.7 1.500v1.300h-5v-1.300c0-.6-.2-1.100-.7-1.500Z"/>', chat: '<path d="M4 5.500h16v11h-8.500l-4 3.500v-3.500H4Z"/><path d="M8 9.500h8M8 12.700h5"/>' };

export type IconName = keyof typeof ICONS;

/* The drawings are our own fixed text, never something that a person wrote, so they may go into the page as they are. */

export const Icon = ({ name, fill }: { name: IconName; fill?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
);

/** A drawing of food, such as "pizza" or "pizza:ham". */
export const Art = ({ spec }: { spec: string }) => (
  <svg className="art" viewBox="0 0 120 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art(spec).replace(/^<svg[^>]*>|<\/svg>$/g, "") }} />
);
