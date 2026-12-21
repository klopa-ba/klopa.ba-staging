type Change = { area: "web" | "business" | "admin"; bs: string; en: string };

/** What colleagues can see or use after each update. The newest one goes first. Write for people who do not read code. */
export const CHANGES: { date: string; title: [string, string]; items: Change[] }[] = [
  {
    date: "2026-12-21",
    title: ["Izgled kao u prototipu i lista napretka", "The look of the prototype and the list of progress"],
    items: [
      { area: "web", bs: "Početna stranica, stranica objekta, dnevna ponuda i registracija izgledaju kao u prototipu.", en: "The home page, the shop page, the daily offer and the registration look like in the prototype." },
      { area: "web", bs: "Izbor vrste objekta i hrane sa slikama, i prozor s filterima. Pretraga radi dok kucate.", en: "Choosing the type of shop and food with pictures, and a window with filters. The search works while typing." },
      { area: "web", bs: "Jelo bez fotografije ima crtež. Dodir na jelo otvara prozor s opisom i alergenima.", en: "A dish without a photo has a drawing. Touching a dish opens a window with the description and allergens." },
      { area: "business", bs: "Bočni meni, izbor objekta na vrhu i nova početna stranica objekta.", en: "Side menu, choice of the shop at the top and a new home page of the shop." },
      { area: "business", bs: "Meni: dodavanje, uređivanje i brisanje jela i kategorija otvara se u prozoru, bez odlaska sa stranice. Zvjezdica dodaje jelo u preporučena.", en: "Menu: adding, editing and deleting dishes and categories opens in a window, without leaving the page. The star adds a dish to the recommended ones." },
      { area: "business", bs: "Za jelo se bira crtež i vrsta hrane po kojoj ga gosti nalaze na početnoj stranici.", en: "A dish has a drawing and a kind of food by which guests find it on the home page." },
      { area: "business", bs: "Nova stranica „Usluge i QR kodovi”. Kartica se može štampati četiri puta na jednom papiru.", en: "New page “Services and QR codes”. The card can be printed four times on one sheet." },
      { area: "admin", bs: "Lista objekata s filterima po usluzi, vidljivosti, gradu i statusu.", en: "List of shops with filters by service, visibility, town and status." },
      { area: "admin", bs: "Nova stranica „Napredak”: sve funkcije prototipa, šta je gotovo i šta nedostaje.", en: "New page “Progress”: all functions of the prototype, what is finished and what is missing." },
      { area: "admin", bs: "Stranica „Promjene” ima filter: gost, objekat, admin.", en: "The page “Changes” has a filter: guest, business, admin." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Akcije, dnevna ponuda i nacrt menija", "Reduced prices, daily offer and menu draft"],
    items: [
      { area: "web", bs: "Stara cijena je precrtana pored nove, a istaknuta napomena je ispod jela.", en: "The old price is crossed out beside the new one, and a highlighted note is below the dish." },
      { area: "web", bs: "Dnevna ponuda je na vrhu menija, a ima i svoju stranicu za cijelu sedmicu.", en: "The daily offer is at the top of the menu, and has its own page for the whole week." },
      { area: "business", bs: "Stara cijena i istaknuta napomena za jelo. Stara cijena ne može biti veća od redovne u zadnjih 30 dana.", en: "Old price and highlighted note for a dish. The old price cannot be higher than the regular one of the last 30 days." },
      { area: "business", bs: "Nova stranica „Dnevna ponuda”: jela za izabrane dane, link i QR kod.", en: "New page “Daily offer”: dishes for chosen days, link and QR code." },
      { area: "business", bs: "Novi meni se može pripremiti u nacrtu, pregledati, objaviti ili odbaciti. Prethodni meni se može vratiti.", en: "A new menu can be prepared as a draft, previewed, published or discarded. The previous menu can be brought back." },
      { area: "business", bs: "Pretraga jela na stranici menija.", en: "Search for dishes on the menu page." },
      { area: "business", bs: "Dugmad za novo jelo, novu kategoriju, uređivanje i brisanje vide se odmah na stranici menija, i u nacrtu.", en: "The buttons for a new dish, a new category, editing and deleting are visible right on the menu page, also in a draft." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Registracija objekta", "Registering a shop"],
    items: [
      { area: "web", bs: "Novi objekat se prijavljuje obrascem. Link je na dnu početne stranice.", en: "A new shop applies with a form. The link is at the bottom of the home page." },
      { area: "admin", bs: "Stranica „Zahtjevi” s brojem novih. Admin prihvata ili odbija, a poslije može obrisati podatke.", en: "A page “Requests” with the number of new ones. Admin accepts or rejects, and can delete the data afterwards." },
      { area: "admin", bs: "Kod prihvatanja je obrazac za novi objekat već popunjen, s predloženim korisničkim imenom i lozinkom.", en: "When accepting, the form for a new shop is already filled in, with a suggested username and password." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Fotografije i pretraga", "Photos and search"],
    items: [
      { area: "web", bs: "Pretraga objekata i jela dok kucate, i bez kvačica: „cevapi” nalazi ćevape.", en: "Search for shops and dishes while typing, also without special letters." },
      { area: "web", bs: "Izbor grada. Izbor se pamti.", en: "Choose a town. The choice is remembered." },
      { area: "web", bs: "Filteri: otvoreno sada, vrsta objekta, usluga, vegetarijansko, vegansko i bez glutena.", en: "Filters: open now, business type, service, vegetarian, vegan and gluten-free." },
      { area: "web", bs: "Fotografije jela i objekta. Dodir na fotografiju jela otvara veliku.", en: "Photos of dishes and shops. A tap on the photo of a dish opens the large one." },
      { area: "business", bs: "Vlasnik i menadžer dodaju, mijenjaju i brišu fotografiju jela i naslovnu fotografiju objekta.", en: "The owner and manager add, change and delete the photo of a dish and the cover photo of the shop." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Digitalni meni, prvi dio", "Digital menu, first part"],
    items: [
      { area: "web", bs: "Testna verzija je na internetu, uz zajedničku lozinku.", en: "The test version is online, behind a shared password." },
      { area: "web", bs: "Stranica objekta: meni, cijene, alergeni, oznake, radno vrijeme i pretraga jela.", en: "Shop page: menu, prices, allergens, labels, opening hours and dish search." },
      { area: "business", bs: "Vlasnik i menadžer uređuju kategorije i jela. Gosti vide promjene odmah.", en: "The owner and manager edit categories and dishes. Guests see changes at once." },
      { area: "business", bs: "Svo osoblje može označiti jelo kao rasprodano.", en: "All staff can mark a dish as sold out." },
      { area: "business", bs: "Podaci objekta, radno vrijeme i neradni dani.", en: "Shop details, opening hours and closed days." },
      { area: "business", bs: "Link i QR kod za štampu.", en: "Link and QR code to print." },
      { area: "admin", bs: "Dodavanje objekta i vlasnika, odobravanje, obustava, usluge i nova lozinka za vlasnika.", en: "Adding a shop and its owner, approving, suspending, services and a new password for the owner." },
      { area: "admin", bs: "Pretraga objekata i spisak onoga što objektu još nedostaje.", en: "Search for shops, and a list of what a shop still misses." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Prijava i nalozi", "Sign-in and accounts"],
    items: [
      { area: "business", bs: "Prijava korisničkim imenom i lozinkom. Svako vidi samo svoje objekte.", en: "Sign-in with a username and password. Everybody sees only their own shops." },
      { area: "business", bs: "Vlasnik vidi sve svoje objekte na jednom mjestu.", en: "An owner sees all their shops in one place." },
      { area: "business", bs: "Vlasnik pravi naloge za osoblje ili zajednički tablet, bira ulogu i objekte, mijenja lozinku i isključuje nalog.", en: "The owner creates accounts for staff or a shared tablet, chooses the role and shops, sets a new password and turns an account off." },
      { area: "business", bs: "Aktivnosti: ko se prijavio i šta je promijenjeno na nalozima.", en: "Activity: who signed in and what was changed on accounts." },
      { area: "admin", bs: "Prijava s kodom iz aplikacije, spisak svih objekata i aktivnosti.", en: "Sign-in with a code from an app, a list of all shops, and activity." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Početak", "Start"],
    items: [{ area: "web", bs: "Spisak testnih objekata, na bosanskom i engleskom.", en: "List of the test shops, in Bosnian and English." }],
  },
];
