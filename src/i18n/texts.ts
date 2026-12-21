/** All texts of the interface: [Bosnian, English]. */
export const LANGS = ["bs", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = "lang";
export const isLang = (x: unknown): x is Lang => LANGS.includes(x as Lang);

export const TEXTS = {
  "app.test": ["Testna verzija. Svi podaci su izmišljeni.", "Test version. All data is invented."],
  "app.language": ["Jezik", "Language"],
  "app.loading": ["Učitavanje…", "Loading…"],
  "app.notFound": ["Ova stranica ne postoji.", "This page does not exist."],
  "app.error": ["Nešto nije uspjelo. Pokušajte ponovo.", "Something went wrong. Please try again."],
  "app.retry": ["Pokušaj ponovo", "Try again"],
  "app.home": ["Početna", "Home"],
  "web.title": ["Objekti", "Shops"],
  "web.none": ["Još nema objekata.", "There are no shops yet."],
  "business.name": ["Poslovni portal", "Business portal"],
  "admin.name": ["Admin portal", "Admin portal"],
  "portal.soon": ["Prijava još nije napravljena. Dolazi u fazi 1.", "Sign-in is not built yet. It comes in phase 1."],
  "service.menu": ["Digitalni meni", "Digital menu"],
  "service.reservations": ["Rezervacije", "Reservations"],
  "service.tables": ["Narudžbe sa stola", "Table orders"],
  "service.pickup": ["Preuzimanje", "Pickup"],
  "service.delivery": ["Dostava", "Delivery"],
} as const satisfies Record<string, readonly [string, string]>;

export type TextKey = keyof typeof TEXTS;
export const translator = (lang: Lang) => (key: TextKey) => TEXTS[key][lang === "en" ? 1 : 0];
