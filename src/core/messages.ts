import { plain } from "./menu";

/* Messages of a shop to its customers. The browser shows the price with these rules, the server uses them again. Money is in feninga without VAT. */

/** The most in one purchase. */
export const MESSAGE_MAX = 1000;
export const AUDIENCES = ["all", "regular", "away"] as const;
export type Audience = (typeof AUDIENCES)[number];
/** A regular customer has this many completed orders in the last days. */
export const REGULAR = { orders: 3, days: 30 } as const;
/** The last order is older than this. */
export const AWAY_DAYS = 21;
/** An order in the days after a message counts as its result. */
export const RESULT_DAYS = 3;

/** The price of one message when a shop buys at least `from`. The list begins with 1 and goes up. */
export type MessagePrice = { from: number; price: number };
export const validCount = (n: number) => Number.isInteger(n) && n >= 1 && n <= MESSAGE_MAX;
/** The last row that fits counts. */
export const unitPrice = (list: MessagePrice[], n: number) => list.filter((p) => p.from <= n).at(-1)!.price;
export const totalPrice = (list: MessagePrice[], n: number) => n * unitPrice(list, n);
/** A greater number that costs less, or undefined. */
export const better = (list: MessagePrice[], n: number) =>
  list.filter((p) => p.from > n && totalPrice(list, p.from) < totalPrice(list, n)).map((p) => p.from).sort((a, b) => totalPrice(list, a) - totalPrice(list, b) || b - a)[0] as number | undefined;
/** The first row begins with 1, every next one has a greater number and is not more expensive. */
export const validPrices = (list: MessagePrice[]) => list.length > 0 && list.every((p, i) => validCount(p.from) && (i ? p.from > list[i - 1].from && p.price <= list[i - 1].price : p.from === 1));

const CONTACT = /https?:|www\.|[\w-]\.(com|ba|net|org|info|hr|rs|eu|shop)\b|\w@\w|@\w{3}|\b(viber|whats ?app|instagram|facebook|telegram|tik ?tok|messenger)/;
const PHONE = /(?:(?:\+|\b00)\s*387|\b0[\s-]*[3-6][\s-]*\d)(?:[\s\-/.]*\d){5,}/;
/** A phone number, a link, an email address or a social network. */
export const hasContact = (text: string) => { const x = plain(text); return CONTACT.test(x) || PHONE.test(x); };
