type Change = { area: "web" | "business" | "admin"; bs: string; en: string };

/** What colleagues can see or use after each update. The newest one goes first. Write for people who do not read code. */
export const CHANGES: { date: string; title: [string, string]; items: Change[] }[] = [
  {
    date: "2026-12-22",
    title: ["Promo kodovi i poruka objekta", "Promo codes and the message of a shop"],
    items: [
      { area: "web", bs: "U korpi se može upisati promo kod. Popust se odmah vidi na računu, a ako kod ne vrijedi, piše zašto.", en: "A promo code can be typed in the cart. The discount is shown on the receipt at once, and when a code does not work, the page says why." },
      { area: "web", bs: "Stranica objekta pokazuje poruku objekta i njegove kodove. Jedan dodir stavlja kod u korpu, i prije prvog jela.", en: "The page of a shop shows its message and its codes. One tap puts a code in the cart, even before the first dish." },
      { area: "web", bs: "Kodovi koji vrijede samo za stolom vide se i online, s pozivom da gost dođe.", en: "Codes that work only at the table are also shown online, with an invitation to come in." },
      { area: "web", bs: "Filter za akcije na početnoj stranici nalazi i objekte s kodom za online narudžbe.", en: "The filter for offers on the home page also finds shops with a code for online orders." },
      { area: "business", bs: "Nova stranica „Akcije i kodovi” za vlasnika i menadžera: postotak, iznos ili besplatna dostava, s najmanjom narudžbom, rokom, brojem korištenja i „jednom po kupcu”. Mora biti u pretplati.", en: "New page “Offers and codes” for the owner and manager: percent, amount or free delivery, with a smallest order, an end date, a number of uses and “once per customer”. It must be in the subscription." },
      { area: "business", bs: "Za svaki kod se bira gdje vrijedi: online, u objektu ili oboje. Vidi se koliko je puta korišten i koliko je popusta dato.", en: "For each code you choose where it works: online, in the venue or both. You see how often it was used and how much discount was given." },
      { area: "business", bs: "Kod može biti skriven: ne vidi se na stranici, nego ga objekat sam šalje gostima.", en: "A code can be hidden: it is not on the page, the shop sends it to guests itself." },
      { area: "business", bs: "Osoblje može dodati kod u „Nova narudžba”. „Sve narudžbe” se mogu pretražiti po kodu.", en: "Staff can add a code in “New order”. “All orders” can be searched by code." },
      { area: "admin", bs: "„Akcije i kodovi” se sada mogu dodati u pretplatu objekta i isključiti na kartici „Funkcije”. Pregled objekta pokazuje broj narudžbi s kodom.", en: "“Offers and codes” can now be added to the subscription of a shop and switched off on the tab “Functions”. The overview of a shop shows the number of orders with a code." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Recenzije i prijave problema", "Reviews and complaints"],
    items: [
      { area: "web", bs: "Kupac može ocijeniti završenu narudžbu s 1 do 5 zvjezdica i komentarom, jednom po narudžbi.", en: "Customers can rate a completed order with 1 to 5 stars and a comment, once for each order." },
      { area: "web", bs: "Ocjene se vide na početnoj stranici i na stranici objekta, s odgovorima objekta. Može se filtrirati i poredati po ocjeni.", en: "Ratings are shown on the home page and on the page of the shop, with the replies of the shop. Shops can be filtered and sorted by rating." },
      { area: "web", bs: "Uz narudžbu se može prijaviti problem, npr. da nedostaje jelo. Kupac tu vidi i odgovor Klope.", en: "A problem can be reported next to an order, for example a missing dish. The customer sees the answer of Klopa there." },
      { area: "web", bs: "Nova stranica „Kako vam je bilo?”: recenzija na Googleu ili lična poruka vlasniku. Svaki gost vidi obje mogućnosti.", en: "New page “How was it?”: a review on Google or a private message to the owner. Every guest sees both options." },
      { area: "business", bs: "Nova stranica „Recenzije”: vlasnik i menadžer čitaju ocjene i odgovaraju. Odgovor vide svi i ne može se promijeniti.", en: "New page “Reviews”: the owner and the manager read ratings and reply. Everybody sees the reply, and it cannot be changed." },
      { area: "business", bs: "Nova stranica „Google recenzije”: link, QR kartica za štampu, podsjetnik gostu sat nakon narudžbe i broj posjeta. Mora biti u pretplati.", en: "New page “Google reviews”: the link, a QR card to print, a reminder for the guest an hour after the order, and the number of visits. It must be in the subscription." },
      { area: "business", bs: "Lične poruke gostiju čita samo vlasnik, ni menadžer ni Klopa.", en: "Only the owner reads the private messages of guests, not the manager and not Klopa." },
      { area: "admin", bs: "Nova stranica „Prijave problema”: Klopa čita prijave kupaca, mijenja status i upisuje rješenje koje kupac vidi.", en: "New page “Complaints”: Klopa reads the reports of customers, changes the status and writes the resolution that the customer sees." },
      { area: "admin", bs: "Kad kupac prijavi da objekat traži narudžbu mimo Klope, to vidi samo Klopa, a ne i objekat.", en: "When a customer reports that a shop wants orders outside Klopa, only Klopa sees it, not the shop." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Paketi, besplatni mjeseci i računi Klope", "Packages, free months and invoices of Klopa"],
    items: [
      { area: "business", bs: "Nova stranica „Paket i računi” za vlasnika: šta objekat plaća, račun za ovaj mjesec, svi paketi i cijene, i računi koji se mogu štampati.", en: "New page “Plan and invoices” for the owner: what the shop pays, the bill for this month, all plans and prices, and invoices that can be printed." },
      { area: "business", bs: "Vlasnik može zatražiti drugi paket ili uslugu. Ništa se ne mijenja dok Klopa ne odobri, a odgovor i novi račun stižu u „Obavještenja”.", en: "The owner can request another plan or a service. Nothing changes until Klopa approves, and the answer and new invoices arrive under “Notifications”." },
      { area: "business", bs: "Kad vlasnik traži druge usluge, odmah vidi sadašnju i novu mjesečnu cijenu. Menadžer i osoblje ne vide cijene.", en: "When the owner asks for other services, the current and the new monthly price are shown. Managers and staff do not see prices." },
      { area: "business", bs: "Dnevna ponuda, jezici menija i kasa rade samo ako su u pretplati i uključeni. Inače stranica objašnjava zašto, a vlasnik ih može zatražiti.", en: "The daily offer, menu languages and the cash page work only when they are in the subscription and switched on. Otherwise the page says why, and the owner can request them." },
      { area: "admin", bs: "Nova stranica „Računi”: na kraju mjeseca pripremite račune svih objekata, dodate stavku ili popust, pošaljete ih i označite plaćene. Lista se može preuzeti za Excel.", en: "New page “Invoices”: at the end of the month prepare the invoices of all shops, add a line or a discount, send them and mark the paid ones. The list can be downloaded for Excel." },
      { area: "admin", bs: "Poslan račun se više ne može promijeniti ni obrisati. E-mail se još ne šalje: objekat vidi račun u svom portalu.", en: "A sent invoice can no longer be changed or deleted. No email is sent yet: the shop sees the invoice in its portal." },
      { area: "admin", bs: "Nova stranica „Paketi i cijene”: nazivi, cijene i usluge tri paketa, cijena svake usluge i broj besplatnih mjeseci.", en: "New page “Plans and prices”: names, prices and services of the three plans, the price of each service and the number of free months." },
      { area: "admin", bs: "Svaki objekat ima karticu „Paket i računi” s dogovorenim cijenama i besplatnim periodom, i karticu „Funkcije” s prekidačima.", en: "Every shop has a tab “Plan and invoices” with agreed prices and the free period, and a tab “Functions” with switches." },
      { area: "admin", bs: "Lista objekata pokazuje paket, račun za ovaj mjesec i dug, a može se tražiti ko kasni i kome ističe besplatni period. Početna stranica pokazuje promet i prihod.", en: "The list of shops shows the plan, the bill of this month and the debt, and can show who is late and whose free period ends. The first page shows turnover and income." },
      { area: "admin", bs: "U postavkama su podaci Klope za račune, rok plaćanja i PDV od 17 %, koji je na početku isključen.", en: "The settings have Klopa's details for invoices, the days to pay and 17% VAT, which is off at the start." },
      { area: "web", bs: "Iznad obrasca za registraciju piše koliko mjeseci je besplatno i od koje cijene počinju paketi.", en: "Above the registration form it says how many months are free and where the prices start." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Dostava: zone, adrese i vozač", "Delivery: zones, addresses and the driver"],
    items: [
      { area: "web", bs: "Kupac sačuva adresu i označi je na pravoj karti grada. Može imati više adresa, a poslije je samo izabere.", en: "Customers save an address and mark it on a real street map. They can have several, and later just choose one." },
      { area: "web", bs: "Hrana se može naručiti na adresu. Korpa pokazuje zonu, cijenu dostave, minimum, vrijeme i koliko još treba do besplatne dostave. Van zona se ne može naručiti.", en: "Food can be ordered to an address. The cart shows the zone, the delivery price, the minimum, the time and how much is left until free delivery. Outside the zones nobody can order." },
      { area: "web", bs: "Stranica objekta ima zone na karti i tabelu cijena. Kupac vidi koja je zona njegova.", en: "The page of a shop has the zones on a map and a table of prices. Customers see which zone is theirs." },
      { area: "web", bs: "Početna stranica ima nove filtere: besplatna dostava, udaljenost i vrijeme dostave. Može se poredati po najjeftinijoj dostavi i najbližem objektu.", en: "The home page has new filters: free delivery, distance and delivery time. Shops can be sorted by cheapest delivery and by nearest." },
      { area: "web", bs: "Ko ima sačuvanu adresu, vidi samo objekte iz tog grada. Izbor grada se tada više ne prikazuje.", en: "People with a saved address see only shops of that town. The choice of towns is then no longer shown." },
      { area: "business", bs: "Nova stranica „Zone dostave”: vlasnik ili menadžer na karti nacrta do tri zone i za svaku upiše cijenu, minimum, vrijeme vožnje i besplatnu dostavu.", en: "New page “Delivery zones”: the owner or manager draws up to three zones on the map and enters a price, minimum, driving time and free delivery for each." },
      { area: "business", bs: "Dostave stižu na „Narudžbe uživo” s adresom, zonom i linkom za Google Maps. Nova kolona „Na putu” pokazuje šta je vozač preuzeo.", en: "Deliveries arrive under “Live orders” with the address, the zone and a link to Google Maps. The new column “On the way” shows what the driver has taken." },
      { area: "business", bs: "Novi ekran „Vozač”: adresa, telefon, ruta, dostavljeno, neuspjela dostava i naplata. Nalog vozača vidi samo dostave. Ekran se uključuje na stranici „Usluge”.", en: "New screen “Driver”: address, phone, route, delivered, failed delivery and payment. The account of a driver sees only deliveries. The screen is switched on under “Services”." },
      { area: "business", bs: "„Nova narudžba” prima i dostavu preko telefona. Kasa posebno pokazuje naplaćenu dostavu.", en: "“New order” also takes a delivery by phone. The cash page shows the delivery fees separately." },
      { area: "admin", bs: "Admin otvara zone i ekran vozača kao objekat, vidi grad kupca i može isključiti nove filtere. Ulicu kupca Admin ne vidi na listi kupaca.", en: "Admin opens the zones and the driver screen as the shop, sees the town of a customer and can switch the new filters off. The list of customers does not show the street." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Prijava preko Googlea", "Sign-in with Google"],
    items: [
      { area: "web", bs: "Kupac se može prijaviti dugmetom „Nastavi s Google računom”. Prvi put upiše samo telefon, a ime je već popunjeno. Dugme se vidi kad vlasnici uključe Google.", en: "Customers can sign in with the button “Continue with Google”. The first time they only enter the phone, the name is already filled in. The button appears when the owners switch Google on." },
      { area: "web", bs: "Profil koji koristi Google više se ne može otvoriti kodom s ekrana. Nalozi objekata i Admina i dalje imaju korisničko ime i lozinku.", en: "A profile that uses Google can no longer be opened with the code from the screen. Accounts of shops and Admin still have a username and password." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Preuzimanje, profil kupca i kasa", "Pickup, customer profile and cash"],
    items: [
      { area: "web", bs: "Kupac se prijavljuje emailom i kodom, a prvi put upiše ime i telefon. Na testnoj stranici se kod vidi na ekranu, jer emailove još ne šaljemo.", en: "Customers sign in with an email and a code, and enter their name and phone the first time. On the test site the code is shown on the screen, because we send no emails yet." },
      { area: "web", bs: "Hrana se može naručiti za preuzimanje: što prije ili u izabrano vrijeme do dva dana unaprijed. Plaća se gotovinom, a kupac može reći s kojom novčanicom dolazi.", en: "Food can be ordered for pickup: as soon as possible or at a chosen time up to two days ahead. Payment is in cash, and customers can say which banknote they bring." },
      { area: "web", bs: "Kupac prati narudžbu korak po korak, može je otkazati dok je objekat ne prihvati, i jednim dodirom naručiti isto ponovo.", en: "Customers follow the order step by step, can cancel it until the shop accepts it, and order the same again with one tap." },
      { area: "web", bs: "Nove stranice: Moje narudžbe, Omiljeni, Profil sa slikom i Obavještenja. Na telefonu su u traci na dnu.", en: "New pages: My orders, Favourites, Profile with a picture, and Notifications. On a phone they are in the bar at the bottom." },
      { area: "business", bs: "Narudžbe za preuzimanje stižu na „Narudžbe uživo” s imenom, telefonom, vremenom i kusurom. Tabla se može filtrirati po vrsti narudžbe.", en: "Pickup orders arrive under “Live orders” with name, phone, time and change. The board can be filtered by kind of order." },
      { area: "business", bs: "Nakon preuzimanja se posebno potvrđuje naplata. Greška se može ispraviti, a u narudžbi ostaje ko je i zašto to uradio.", en: "After pickup the payment is confirmed separately. A mistake can be corrected, and the order keeps who did it and why." },
      { area: "business", bs: "Dugme sa zastavicom označava da kupac nije došao. Završena narudžba se može vratiti u pripremu.", en: "The button with a flag marks that the customer did not come. A completed order can go back to preparation." },
      { area: "business", bs: "Nova stranica „Kasa” za vlasnika i menadžera: očekivana gotovina za zadnjih 14 dana, izbrojani novac, razlika i zaključivanje dana. Broji samo preuzimanje.", en: "New page “Cash” for owners and managers: expected cash of the last 14 days, counted money, the difference and closing the day. It counts only pickup." },
      { area: "business", bs: "„Nova narudžba” prima i preuzimanje preko telefona. „Sve narudžbe” se traže i po telefonu i vrsti, i pokazuju ranije narudžbe istog kupca.", en: "“New order” also takes pickup by phone. “All orders” can be searched by phone and kind, and shows earlier orders of the same customer." },
      { area: "business", bs: "Preuzimanje ima svoju pauzu, svoj rok čekanja i, ko želi, završetak po vremenu.", en: "Pickup has its own pause, its own waiting limit and, if you want, completion by time." },
      { area: "admin", bs: "„Kupci” pokazuju narudžbe, potrošeno, otkazano i nepreuzeto. Kupac je sada rizičan od 3 nepreuzete narudžbe, a ne više od 3 propuštene rezervacije.", en: "“Customers” shows orders, money spent, cancelled and not picked up. A customer is now risky from 3 orders that were not picked up, no longer from 3 missed reservations." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Svi nalozi u Adminu", "All accounts in Admin"],
    items: [
      { area: "admin", bs: "Nova stranica „Nalozi”: svi vlasnici i osoblje svih objekata, s pretragom. Admin im može postaviti novu lozinku ili isključiti nalog.", en: "New page “Accounts”: all owners and staff of all shops, with a search. Admin can set a new password for them or turn the account off." },
      { area: "admin", bs: "Dugme „Novi Admin” dodaje još jednog Admina. Za to upisujete i svoju lozinku.", en: "The button “New Admin” adds one more Admin. You also enter your own password for it." },
      { area: "business", bs: "Vlasnik u „Aktivnostima” vidi kad je Klopa promijenila lozinku ili isključila nalog.", en: "The owner sees under “Activity” when Klopa changed a password or turned an account off." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Narudžbe za stolom", "Table orders"],
    items: [
      { area: "web", bs: "Gost skenira QR kod na stolu, bira jela i šalje narudžbu konobaru. Ne treba nalog ni aplikacija.", en: "Guests scan the QR code on the table, choose dishes and send the order to the waiter. No account or app is needed." },
      { area: "web", bs: "Uz jelo se bira veličina i dodaci, izbacuju sastojci i piše napomena. Cijena se mijenja odmah.", en: "With a dish guests choose the size and extras, leave out ingredients and write a note. The price changes at once." },
      { area: "web", bs: "Gost može pozvati konobara ili zatražiti račun, i vidi kad je narudžba prihvaćena i kad će biti gotova. Plaća u objektu, ne preko Klope.", en: "Guests can call the waiter or ask for the bill, and see when the order is accepted and when it will be ready. They pay in the shop, not through Klopa." },
      { area: "business", bs: "Nova stranica „Narudžbe uživo”: nove narudžbe i pozivi stižu sami, sa zvukom, upozorenjem na alergiju i bojom kad gost predugo čeka.", en: "New page “Live orders”: new orders and calls arrive by themselves, with a sound, an allergy warning and a colour when a guest waits too long." },
      { area: "business", bs: "Posebni ekrani za konobara i kuhinju. Uključuju se na stranici „Usluge i QR kodovi”.", en: "Separate screens for the waiter and the kitchen. Switch them on at the page “Services and QR codes”." },
      { area: "business", bs: "Nova stranica „Stolovi”: dodavanje stolova, QR kodovi za štampu, novi kod i pravila za narudžbe sa stola.", en: "New page “Tables”: add tables, print QR codes, make a new code and set the rules for orders from tables." },
      { area: "business", bs: "„Nova narudžba” za goste bez telefona, „Sve narudžbe” s pretragom, bilješkama i štampom, i zvonce s obavještenjima.", en: "“New order” for guests without a phone, “All orders” with search, notes and printing, and a bell with notifications." },
      { area: "business", bs: "U meniju su nove „Opcije i dodaci”: veličine i dodaci s cijenama, koje povezujete s više jela.", en: "The menu has new “Options and extras”: sizes and extras with prices that you attach to several dishes." },
      { area: "business", bs: "Prekidač „Primamo narudžbe” na vrhu zaustavlja sve narudžbe. Na početnoj se posebno pauziraju narudžbe za stolom.", en: "The switch “Taking orders” at the top stops all orders. On the dashboard you can pause only table orders." },
      { area: "admin", bs: "Nova stranica „Narudžbe”: narudžbe svih objekata s pretragom po gradu, objektu, statusu i datumu.", en: "New page “Orders”: the orders of all shops, with a search by town, shop, status and date." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Rezervacije", "Reservations"],
    items: [
      { area: "web", bs: "Gost rezerviše sto na stranici objekta bez naloga: broj gostiju, dan, vrijeme, ime i telefon.", en: "Guests reserve a table on the page of the shop without an account: number of guests, day, time, name and phone." },
      { area: "web", bs: "Gost može izabrati dio objekta ili slobodan sto na tlocrtu.", en: "Guests can choose an area or a free table on the floor plan." },
      { area: "web", bs: "Nova stranica „Moje rezervacije”: odgovor objekta, promjena, otkazivanje i privatni link za drugi uređaj. Poruke gostima još ne šaljemo.", en: "New page “My reservations”: the answer of the shop, changing, cancelling and a private link for another device. We do not send messages to guests yet." },
      { area: "business", bs: "Nova stranica „Rezervacije”: novi zahtjevi, lista, prikaz uživo, kalendar i uređivač stolova. Broj u meniju pokazuje koliko zahtjeva čeka.", en: "New page “Reservations”: new requests, list, live view, calendar and table editor. The number in the menu shows how many requests wait." },
      { area: "business", bs: "Osoblje potvrđuje, odbija, bira stolove, upisuje goste koji zovu i bilježi ko je stigao ili nije došao.", en: "Staff confirm, decline, choose tables, enter guests who call and note who arrived or did not come." },
      { area: "business", bs: "Dva gosta ne mogu dobiti isti sto u isto vrijeme.", en: "Two guests cannot get the same table at the same time." },
      { area: "business", bs: "Vlasnik i menadžer određuju pravila, blokiraju termine i brojeve telefona, i pauziraju rezervacije. Kuhinja i dostavljači ne vide goste.", en: "The owner and manager set the rules, block times and phone numbers, and pause reservations. The kitchen and drivers do not see guests." },
      { area: "admin", bs: "Nova stranica „Kupci”: ko rezerviše, ko nije došao i koje brojeve su objekti prijavili. Klopa može blokirati broj u svim objektima.", en: "New page “Customers”: who reserves, who did not come and which numbers shops reported. Klopa can block a number in all shops." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Njemački i turski meni, kuhinje i novi filteri", "German and Turkish menu, cuisines and new filters"],
    items: [
      { area: "business", bs: "Nova stranica „Jezici menija”: dodajte njemački ili turski i vidite koliko je prevedeno.", en: "New page “Menu languages”: add German or Turkish and see how much is translated." },
      { area: "business", bs: "Prevode upisujete sami, a dugme „Prevedi automatski” popuni poznate nazive jela. Svaki jezik ima svoj QR kod.", en: "You write the translations yourself, and the button “Translate automatically” fills in well-known dish names. Every language has its own QR code." },
      { area: "business", bs: "U postavkama objekat sam bira vrste objekta, hranu koje nema u meniju, vrste kuhinje, halal i uobičajeno vrijeme pripreme.", en: "In the settings the shop itself chooses its types, food that is not on the menu, cuisine types, halal and the usual preparation time." },
      { area: "web", bs: "Gost bira jezik menija na stranici objekta i na dnevnoj ponudi.", en: "Guests choose the menu language on the page of the shop and on the daily offer." },
      { area: "web", bs: "Novi filteri: akcije, raspon cijena, vrijeme pripreme, vrsta kuhinje i halal. Objekti se mogu poredati po brzini pripreme.", en: "New filters: offers, price range, preparation time, cuisine type and halal. Shops can be sorted by preparation time." },
      { area: "web", bs: "Filter Vegetarijansko sada pokazuje i jela s oznakom Vegansko.", en: "The filter Vegetarian now also shows dishes labelled Vegan." },
      { area: "admin", bs: "Lista „Vrste kuhinje” i pet novih filtera koji se mogu isključiti.", en: "The list “Cuisine types” and five new filters that can be switched off." },
    ],
  },
  {
    date: "2026-12-21",
    title: ["Admin portal i dokumenti za nastavak rada", "Admin portal and documents for continuing the work"],
    items: [
      { area: "admin", bs: "Nova početna stranica „Pregled platforme”: brojevi, izmjene po danima, šta čeka na vas i najaktivniji objekti.", en: "New first page “Platform dashboard”: numbers, changes per day, what waits for you and the most active shops." },
      { area: "admin", bs: "Zvonce s obavještenjima: nove registracije, novi objekti, zahtjevi i podsjetnici.", en: "A bell with notifications: new registrations, new shops, requests and reminders." },
      { area: "admin", bs: "Lista objekata je sada na stranici „Objekti”. Vidi se ko traži usluge, ko ima podsjetnik i ko 14 dana nije ništa mijenjao.", en: "The list of shops is now on the page “Shops”. It shows who asks for services, who has a reminder and who has not changed anything in 14 days." },
      { area: "admin", bs: "Stranica objekta ima kartice: pregled, usluge, podaci, bilješke i historija. Klopa može urediti i meni, dnevnu ponudu i postavke umjesto objekta.", en: "The page of a shop has tabs: overview, services, details, notes and history. Klopa can also edit the menu, the daily offer and the settings for the shop." },
      { area: "admin", bs: "„Otvori kao objekat” pokazuje portal kako ga vidi objekat. Vlasnik u Aktivnostima vidi da je Klopa bila tu.", en: "“Open as the shop” shows the portal as the shop sees it. The owner sees in Activity that Klopa was there." },
      { area: "admin", bs: "Grad, vrsta, logo i boje objekta mogu se mijenjati, a dodani su kontakt i podaci za račun.", en: "Town, type, logo and colours of a shop can be changed, and there are contact and billing details." },
      { area: "admin", bs: "Nova stranica „Kategorije i gradovi”: dodavanje, skrivanje, redoslijed i brisanje, i filteri koje gosti vide.", en: "New page “Categories and towns”: adding, hiding, ordering and deleting, and the filters that guests see." },
      { area: "admin", bs: "Nova stranica „Postavke platforme”: pravila, odobravanje novih objekata i engleski jezik.", en: "New page “Platform settings”: rules, approval of new shops and the English language." },
      { area: "business", bs: "Vlasnik ili menadžer može zatražiti druge usluge. Klopa ih objavljuje nakon dogovora, a objekat vidi historiju.", en: "The owner or manager can ask for other services. Klopa publishes them after an agreement, and the shop sees the history." },
      { area: "web", bs: "Objekti u skrivenom gradu nisu u pretrazi, a njihov link i QR kod i dalje rade.", en: "Shops in a hidden town are not in the search, and their link and QR code still work." },
    ],
  },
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

/** The text of docs/CHANGELOG.md. */
export const changelogPage = () => `# Change log

Do not edit this page. It is written from \`src/i18n/changes.ts\` with \`npm run progress\`. The same list is in the Admin portal under "Promjene".
${CHANGES.map((c, i) => `
## ${CHANGES.length - i}. ${c.title[1]} (${c.date})

${c.items.map((x) => `- **${{ web: "Guests", business: "Business", admin: "Admin" }[x.area]}:** ${x.en}\n`).join("")}`).join("")}`;
