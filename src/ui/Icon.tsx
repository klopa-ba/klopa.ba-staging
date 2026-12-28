import { art, ICONS as COPIED } from "./prototype/art";

/** The drawings of the prototype, and our own ones that it does not have. */
const ICONS = { ...COPIED, /* A cog wheel: the one from the prototype looks like a sun. */ gear: '<path d="M10.25 5.22L10.50 2.52L13.50 2.52L13.75 5.22L15.55 5.97L17.64 4.23L19.77 6.36L18.03 8.45L18.78 10.25L21.48 10.50L21.48 13.50L18.78 13.75L18.03 15.55L19.77 17.64L17.64 19.77L15.55 18.03L13.75 18.78L13.50 21.48L10.50 21.48L10.25 18.78L8.45 18.03L6.36 19.77L4.23 17.64L5.97 15.55L5.22 13.75L2.52 13.50L2.52 10.50L5.22 10.25L5.97 8.45L4.23 6.36L6.36 4.23L8.45 5.97Z"/><circle cx="12" cy="12" r="3"/>', bulb: '<path d="M9 17.500h6M10 20.500h4M8.800 14.700a6.200 6.200 0 1 1 6.400 0c-.5.400-.7.900-.7 1.500v1.300h-5v-1.300c0-.6-.2-1.100-.7-1.500Z"/>', chat: '<path d="M4 5.500h16v11h-8.500l-4 3.500v-3.500H4Z"/><path d="M8 9.500h8M8 12.700h5"/>' };

export type IconName = keyof typeof ICONS;

/* The drawings are our own fixed text, never something that a person wrote, so they may go into the page as they are. */

export const Icon = ({ name, fill }: { name: IconName; fill?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
);

/** A drawing of food, such as "pizza" or "pizza:ham". */
export const Art = ({ spec }: { spec: string }) => (
  <svg className="art" viewBox="0 0 120 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art(spec).replace(/^<svg[^>]*>|<\/svg>$/g, "") }} />
);
