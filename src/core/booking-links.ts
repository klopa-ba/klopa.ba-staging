/** Private links of the reservations made on this device, the newest first. */
export const BOOKINGS_COOKIE = "bookings";
const SECRET = /^[A-Za-z0-9_-]{32}$/, MOST = 20;
export const isSecret = (x: string | undefined): x is string => x !== undefined && SECRET.test(x);
export const savedSecrets = (cookie: string | undefined) => (cookie ?? "").split(".").filter(isSecret).slice(0, MOST);
export const withSecret = (cookie: string | undefined, secret: string) => [...new Set([secret, ...savedSecrets(cookie)])].slice(0, MOST).join(".");
