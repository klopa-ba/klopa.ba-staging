/* The checklist: every function of the prototype and how far staging is.
   Numbers, names and phases come from docs/functions. A test checks that none is missing.
   After a change here run `npm run progress`, which writes docs/PROGRESS.md.

   A line: number, phase (0 = only for the demo), name, and when work has started: works, looks, what is missing.
   "done"  = works like in the prototype. For the look: the same style and arrangement as in the prototype.
   "part"  = a part is missing. The note must say which.
   "skip"  = not needed in staging. The note must say why. */
export type State = "done" | "part" | "no" | "skip";
type Two = [bs: string, en: string];
type Line = [id: string, phase: number, bs: string, en: string, works?: State, look?: State, note?: Two];

const LINES: Line[] = [
  // Guests
  ["C-HOME-1", 2, "Početna stranica", "Home page", "part", "part", ["Nema banera i plaćenih redova (faza 8).", "No banners and paid rows (phase 8)."]],
  ["C-HOME-2", 2, "Pretraga", "Search", "done", "done"],
  ["C-HOME-3", 2, "Izbor grada", "Choose a town", "part", "done", ["Grad se bira iz liste i pamti, a kod prijavljenog kupca vrijedi grad njegove adrese. Nema prepoznavanja po adresi posjetioca.", "From a list and remembered. For a signed-in customer the town of the own address counts. Not from the visitor's address."]],
  ["C-HOME-4", 2, "Vrste objekata i redovi hrane", "Business types and food rows", "done", "done"],
  ["C-HOME-5", 2, "Brzi filteri i prozor s filterima", "Quick filters and filter window", "done", "done", ["Udaljenost traži sačuvanu adresu.", "The distance needs a saved address."]],
  ["C-HOME-6", 2, "Poništavanje filtera", "Clear filters", "done", "done"],
  ["C-HOME-7", 2, "Sortiranje", "Sorting", "done", "done"],
  ["C-HOME-8", 8, "Klizni redovi", "Sliding rows"],
  ["C-HOME-9", 8, "Baneri", "Banners"],
  ["C-HOME-10", 5, "Omiljeni objekat", "Favourite shop", "done", "done"],
  ["C-HOME-11", 2, "Objekat van pretrage", "Shop outside the marketplace", "done", "done"],
  ["C-SHOP-1", 2, "Stranica objekta", "Shop page", "done", "done"],
  ["C-SHOP-2", 2, "Linkovi usluga", "Service links", "done", "done"],
  ["C-SHOP-3", 2, "Samo meni", "Menu only", "done", "done"],
  ["C-SHOP-4", 2, "Pretraga menija", "Search the menu", "done", "done"],
  ["C-SHOP-5", 2, "Skok na kategoriju", "Jump to a category", "done", "done"],
  ["C-SHOP-6", 2, "Jezik menija", "Menu language", "done", "done"],
  ["C-SHOP-7", 2, "Preporučena jela", "Recommended dishes", "done", "done"],
  ["C-SHOP-8", 2, "Stranica dnevne ponude", "Daily offer page", "done", "done"],
  ["C-SHOP-9", 2, "Dijeljenje objekta", "Share the shop", "done", "done"],
  ["C-SHOP-10", 2, "Zatvoreno ili pauzirano", "Closed or paused", "done", "done"],
  ["C-SHOP-11", 6, "Zone dostave", "Delivery zones", "done", "done"],
  ["C-SHOP-12", 8, "Recenzije", "Reviews", "done", "done"],
  ["C-SHOP-13", 8, "Javni promo kodovi", "Public promo codes", "done", "done"],
  ["C-DISH-1", 2, "Prozor jela", "Dish window", "done", "done"],
  ["C-DISH-2", 4, "Veličine i dodaci", "Sizes and extras", "done", "done"],
  ["C-DISH-3", 4, "Uklanjanje sastojaka", "Remove ingredients", "done", "done"],
  ["C-DISH-4", 4, "Napomena za jelo", "Note for a dish", "done", "done"],
  ["C-DISH-5", 4, "Količina", "Quantity", "done", "done"],
  ["C-DISH-6", 4, "Dodavanje u korpu", "Add to cart", "done", "done"],
  ["C-CART-1", 4, "Korpa", "Cart", "done", "done"],
  ["C-CART-2", 4, "Promjena količine, pražnjenje korpe", "Change quantity, empty the cart", "done", "done"],
  ["C-CART-3", 5, "Dostava ili preuzimanje", "Delivery or pickup", "done", "done"],
  ["C-CART-4", 8, "Promo kod", "Promo code", "done", "done"],
  ["C-CART-5", 8, "Korištenje nagrade", "Use a loyalty reward", "done", "done"],
  ["C-CHECKOUT-1", 5, "Narudžba na jednoj stranici", "One-page order", "done", "done"],
  ["C-CHECKOUT-2", 5, "Što prije ili kasnije", "As soon as possible or later", "done", "done"],
  ["C-CHECKOUT-3", 5, "Potreban kusur", "Change needed", "done", "done"],
  ["C-CHECKOUT-4", 4, "Provjera cijene prije slanja", "Price check before sending", "done", "done"],
  ["C-CHECKOUT-5", 5, "Razlozi odbijanja", "Refusals", "done", "done"],
  ["C-ORDER-1", 5, "Praćenje narudžbe", "Follow an order", "done", "done"],
  ["C-ORDER-2", 5, "Otkazivanje narudžbe", "Cancel an order", "done", "done"],
  ["C-ORDER-3", 5, "Odbijena narudžba", "Declined order", "done", "done"],
  ["C-ORDER-4", 5, "Moje narudžbe", "My orders", "done", "done"],
  ["C-ORDER-5", 5, "Ponovi narudžbu", "Order again", "done", "done"],
  ["C-ORDER-6", 8, "Pisanje recenzije", "Write a review", "done", "done"],
  ["C-ORDER-7", 8, "Prigovor", "Complaint", "done", "done"],
  ["C-TABLE-1", 4, "Skeniranje koda na stolu", "Scan a table code", "done", "done"],
  ["C-TABLE-2", 4, "Sesija za stolom", "Table session", "done", "done"],
  ["C-TABLE-3", 4, "Pozovi konobara ili zatraži račun", "Call the waiter or ask for the bill", "done", "done"],
  ["C-TABLE-4", 4, "Slanje narudžbe konobaru", "Send an order to the waiter", "done", "done"],
  ["C-TABLE-5", 4, "Status zahtjeva", "Request status", "done", "done"],
  ["C-RESERVE-1", 3, "Rezervacija", "Reserve", "done", "done"],
  ["C-RESERVE-2", 3, "Rezervacija bez naloga", "Reserve without an account", "done", "done"],
  ["C-RESERVE-3", 3, "Izbor dijela ili stola", "Choose an area or a table", "done", "done"],
  ["C-RESERVE-4", 3, "Velika grupa", "Large group", "done", "done"],
  ["C-RESERVE-5", 3, "Moje rezervacije", "My reservations", "part", "done", ["Odgovor objekta gost vidi na ovoj stranici, a kupac s profilom i pod zvoncem. Emaila i SMS-a još nema (faza 8).", "The guest sees the answer on this page, and a customer with a profile also under the bell. No email or SMS yet (phase 8)."]],
  ["C-RESERVE-6", 3, "Promjena rezervacije", "Change a reservation", "done", "done"],
  ["C-RESERVE-7", 3, "Otkazivanje rezervacije", "Cancel a reservation", "done", "done"],
  ["C-RESERVE-8", 3, "Ograničenja", "Limits", "done", "done"],
  ["C-ACCOUNT-1", 5, "Prijava preko Googlea", "Sign in with Google", "part", "done", ["Napravljeno, ali još nije isprobano s pravim Google računom. Dugme se vidi tek kad se ključ upiše u Vercel.", "Built, but not yet tried with a real Google account. The button appears only when the key is in Vercel."]],
  ["C-ACCOUNT-2", 5, "Prijava kodom iz emaila", "Sign in with an email code", "part", "done", ["Kao u prototipu, kod se vidi na ekranu. Pravi email dolazi kad imamo svoju domenu i servis za email.", "As in the prototype, the code is shown on the screen. Real emails come when we have our own domain and an email service."]],
  ["C-ACCOUNT-3", 5, "Prva prijava", "First sign-in", "done", "done"],
  ["C-ACCOUNT-4", 5, "Odjava", "Sign out", "done", "done"],
  ["C-ACCOUNT-5", 5, "Profil", "Profile", "done", "done"],
  ["C-ACCOUNT-6", 8, "Ponude uključene ili isključene", "Offers on or off", "done", "done"],
  ["C-ACCOUNT-7", 6, "Adrese", "Addresses", "done", "done"],
  ["C-LOYALTY-1", 8, "Kartica vjernosti", "Loyalty card", "done", "done"],
  ["C-LOYALTY-2", 8, "Ocijeni objekat", "Rate the shop", "done", "done"],
  ["C-LOYALTY-3", 5, "Obavijesti", "Notifications", "part", "done", ["Narudžbe, rezervacije, odgovori na recenzije i riješene prijave. Pod „Ponude” su poruke objekata i nagrade za vjernost. Klopina javljanja o besplatnoj dostavi i popustima kod omiljenih dolaze s marketingom.", "Orders, reservations, replies to reviews and resolved complaints. Under “Offers” are messages of shops and loyalty rewards. Klopa's own alerts about free delivery and discounts at favourites come with marketing."]],
  ["C-LOYALTY-4", 8, "Isključivanje jednog objekta", "Turn off one shop", "done", "done"],
  ["C-PARTNER-1", 2, "Obrazac za registraciju", "Registration form", "done", "done"],

  // Business
  ["B-HOME-1", 4, "Početna objekta", "Home page", "part", "part", ["Pokazuje narudžbe i rezervacije danas, ocjenu, najprodavanija jela, meni i radno vrijeme. Grafikoni prometa dolaze s fazom 8.", "Shows orders and reservations of today, the rating, best-selling dishes, menu and hours. Revenue charts come with phase 8."]],
  ["B-HOME-2", 1, "Izbor objekta", "Choose the shop", "done", "done"],
  ["B-HOME-3", 1, "Meni na telefonu", "Menu on a phone", "done", "done"],
  ["B-HOME-4", 4, "Primanje narudžbi uključeno ili isključeno", "Accept orders on or off", "done", "done"],
  ["B-HOME-5", 3, "Pauziranje jedne usluge", "Pause one service", "done", "done"],
  ["B-SERVICES-1", 2, "Stranica usluga", "Services page", "part", "done", ["Usluge, link i historija. Nema ekrana za osoblje.", "Services, link and history. No staff screens."]],
  ["B-SERVICES-2", 2, "Zahtjev za druge usluge", "Ask for other services", "done", "done"],
  ["B-SERVICES-3", 2, "Pretraga ili direktan link", "Marketplace or direct link", "done", "done"],
  ["B-SERVICES-4", 2, "Linkovi i QR kodovi po usluzi", "Links and QR codes per service", "part", "done", ["Za meni i dnevnu ponudu. Link menija vodi i na dostavu i preuzimanje, a posebna kartica za svaku uslugu još ne postoji.", "For the menu and the daily offer. The link of the menu also leads to delivery and pickup, but there is no separate card for each service yet."]],
  ["B-SERVICES-5", 7, "Funkcija koja je isključena", "A function that is off", "done", "done"],
  ["B-SERVICES-6", 4, "Dodatni ekrani za osoblje", "Optional staff screens", "done", "done"],
  ["B-MENU-1", 2, "Stranica menija", "Menu page", "done", "done"],
  ["B-MENU-2", 2, "Izmjena uživo ili u nacrtu", "Edit live or prepare a draft", "done", "done"],
  ["B-MENU-3", 2, "Kategorije", "Categories", "done", "done"],
  ["B-MENU-4", 2, "Jelo", "Dish", "done", "done"],
  ["B-MENU-5", 2, "Jelo dostupno ili rasprodano", "Dish available or sold out", "done", "done"],
  ["B-MENU-6", 2, "Stara cijena", "Old price", "part", "done", ["Radi s pravilom od 30 dana. Izbor online ili u objektu dolazi s naručivanjem (faza 4).", "Works with the 30-day rule. Online or in the shop comes with ordering (phase 4)."]],
  ["B-MENU-7", 2, "Alergeni i oznake", "Allergens and labels", "done", "done"],
  ["B-MENU-8", 4, "Sastojci koji se mogu ukloniti", "Ingredients that can be removed", "done", "done"],
  ["B-MENU-9", 4, "Grupe opcija", "Option groups", "done", "done"],
  ["B-MENU-10", 2, "Brisanje jela", "Delete a dish", "done", "done"],
  ["B-DAILY-1", 2, "Dnevna ponuda", "Daily offer", "done", "done"],
  ["B-LANGUAGES-1", 2, "Jezici", "Languages", "done", "done"],
  ["B-LANGUAGES-2", 2, "Prevođenje", "Translate", "done", "done"],
  ["B-ORDERS-1", 4, "Tabla narudžbi", "Order board", "done", "done"],
  ["B-ORDERS-2", 4, "Zvuk nove narudžbe", "New order sound", "done", "done"],
  ["B-ORDERS-3", 4, "Izbor zvukova", "Choice of sounds", "done", "done"],
  ["B-ORDERS-4", 4, "Prihvatanje", "Accept", "done", "done"],
  ["B-ORDERS-5", 4, "Sljedeći korak", "Next step", "done", "done"],
  ["B-ORDERS-6", 4, "Kratki ili puni koraci", "Short or full steps", "done", "done"],
  ["B-ORDERS-7", 4, "Automatski završetak", "Automatic completion", "done", "done"],
  ["B-ORDERS-8", 4, "Još pet minuta", "Five more minutes", "done", "done"],
  ["B-ORDERS-9", 4, "Odbijanje", "Decline", "done", "done"],
  ["B-ORDERS-10", 5, "Gost nije došao", "Did not come", "done", "done"],
  ["B-ORDERS-11", 5, "Ispravka završene narudžbe", "Correct a completed order", "done", "done"],
  ["B-ORDERS-12", 4, "Boje čekanja", "Waiting colours", "done", "done"],
  ["B-ORDERS-13", 4, "Štampanje listića za kuhinju", "Print a kitchen ticket", "done", "done"],
  ["B-ORDERS-14", 0, "Probna narudžba", "Test order", "skip", "skip", ["Samo za demo.", "Only for the demo."]],
  ["B-REQUESTS-1", 4, "Prihvatanje zahtjeva", "Accept a request", "done", "done"],
  ["B-REQUESTS-2", 4, "Odbijanje zahtjeva", "Decline a request", "done", "done"],
  ["B-REQUESTS-3", 4, "Još vremena, gotovo", "More time, done", "done", "done"],
  ["B-REQUESTS-4", 4, "Ispravka završenog zahtjeva", "Correct a finished request", "done", "done"],
  ["B-REQUESTS-5", 4, "Podsjetnik i jače upozorenje", "Reminder and stronger alert", "done", "done"],
  ["B-REQUESTS-6", 4, "Potvrda završenog zahtjeva", "Confirm a finished request", "skip", "skip", ["Ni u prototipu nema dugmeta. Osoblje ispravlja pogrešan završetak.", "No button in the prototype either. Staff correct a wrong completion."]],
  ["B-CASH-1", 5, "Novac primljen", "Money received", "done", "done"],
  ["B-CASH-2", 5, "Poništavanje primljenog novca", "Take back \"money received\"", "part", "done", ["Radi s razlogom, i piše ko je poništio. Bez PIN-a, jer PIN-ovi dolaze kasnije. Pečat od te narudžbe se tada vraća.", "Works with a reason, and says who did it. Without a PIN, because PINs come later. The stamp of that order is then taken back."]],
  ["B-CASH-3", 5, "Stranica gotovine", "Cash page", "done", "done"],
  ["B-CASH-4", 5, "Zaključivanje dana", "Close the day", "done", "done"],
  ["B-ENTRY-1", 4, "Nova narudžba osoblja", "New order by staff", "done", "done"],
  ["B-ENTRY-2", 6, "Adresa na mapi", "Address on the map", "done", "done"],
  ["B-ENTRY-3", 8, "Promo kod", "Promo code", "done", "done"],
  ["B-STAFF-1", 4, "Konobar", "Waiter", "done", "done"],
  ["B-STAFF-2", 4, "Kuhinja", "Kitchen", "done", "done"],
  ["B-STAFF-3", 6, "Vozač", "Driver", "done", "done"],
  ["B-STAFF-4", 6, "Dodjela vozača", "Assign a driver", "done", "done"],
  ["B-STAFF-5", 6, "Neuspjela dostava", "Failed delivery", "done", "done"],
  ["B-HISTORY-1", 4, "Pretraga i filteri narudžbi", "Search and filters", "done", "done"],
  ["B-HISTORY-2", 4, "Detalji narudžbe", "Order details", "done", "done"],
  ["B-HISTORY-3", 4, "Interna napomena", "Internal note", "done", "done"],
  ["B-HISTORY-4", 4, "Štampanje računa", "Print a receipt", "done", "done"],
  ["B-RESERVATIONS-1", 3, "Stranica rezervacija", "Reservations page", "done", "done"],
  ["B-RESERVATIONS-2", 3, "Potvrda ili odbijanje", "Confirm or decline", "part", "done", ["Gost vidi razlog pod „Moje rezervacije”, a kupac s profilom i pod zvoncem. Emaila i SMS-a još nema (faza 8).", "The guest sees the reason under “My reservations”, and a customer with a profile also under the bell. No email or SMS yet (phase 8)."]],
  ["B-RESERVATIONS-3", 3, "Izbor stolova", "Choose tables", "done", "done"],
  ["B-RESERVATIONS-4", 3, "Nova rezervacija osoblja", "New reservation by staff", "done", "done"],
  ["B-RESERVATIONS-5", 3, "Gost stigao, završeno, nije došao", "Guest arrived, finished, did not come", "done", "done"],
  ["B-RESERVATIONS-6", 3, "Ručna ili automatska potvrda", "Manual or automatic confirmation", "done", "done"],
  ["B-RESERVATIONS-7", 3, "Pravila", "Rules", "part", "done", ["Nema prekidača za email i SMS, jer poruke još ne šaljemo.", "No switches for email and SMS, because we do not send messages yet."]],
  ["B-RESERVATIONS-8", 3, "Blokiranje termina", "Block a time", "done", "done"],
  ["B-RESERVATIONS-9", 3, "Otvaranje uređivača stolova", "Open the table editor", "done", "done"],
  ["B-FLOOR-1", 3, "Uređivanje tlocrta", "Edit the plan", "done", "done"],
  ["B-FLOOR-2", 3, "Alati za uređivanje", "Editing tools", "done", "done"],
  ["B-FLOOR-3", 3, "Uvoz i izvoz", "Import and export", "done", "done"],
  ["B-FLOOR-4", 3, "Prikaz uživo", "Live view", "done", "done"],
  ["B-FLOOR-5", 3, "Smještanje gostiju", "Seat guests", "done", "done"],
  ["B-FLOOR-6", 3, "Kalendar", "Calendar", "done", "done"],
  ["B-FLOOR-7", 3, "Prozor rezervacije", "Reservation window", "done", "done"],
  ["B-FLOOR-8", 3, "Postavke tlocrta", "Plan settings", "done", "done"],
  ["B-TABLES-1", 4, "Dodavanje stolova", "Add tables", "done", "done"],
  ["B-TABLES-2", 4, "Promjena ili brisanje stola", "Change or delete a table", "done", "done"],
  ["B-TABLES-3", 4, "Novi QR kod", "New QR code", "done", "done"],
  ["B-TABLES-4", 4, "Štampanje QR kodova", "Print QR codes", "done", "done"],
  ["B-TABLES-5", 4, "Pravila za QR narudžbe", "Rules for QR orders", "done", "done"],
  ["B-TABLES-6", 4, "Račun stola", "Table bill", "skip", "skip", ["Odluka vlasnika: Klopa samo šalje narudžbu, a gost plaća na kasi objekta.", "Decision of the owners: Klopa only sends the order, and guests pay at the cash register of the shop."]],
  ["B-TABLES-7", 4, "Nova narudžba sa stola", "New order from a table", "skip", "skip", ["Ni u prototipu nema dugmeta. Sto se bira u „Nova narudžba“.", "No button in the prototype either. The table is chosen in “New order”."]],
  ["B-TABLES-8", 4, "Narudžbe jednog stola na tabli", "Orders of one table on the board", "skip", "skip", ["Ni u prototipu nema dugmeta. Narudžbe jednog stola nalazi pretraga u „Sve narudžbe“.", "No button in the prototype either. The search in “All orders” finds the orders of one table."]],
  ["B-TABLES-9", 4, "Stolovi uživo ili postavke", "Live tables or setup", "skip", "skip", ["Odluka vlasnika: Klopa samo šalje narudžbu, a gost plaća na kasi objekta.", "Decision of the owners: Klopa only sends the order, and guests pay at the cash register of the shop."]],
  ["B-DELIVERY-1", 6, "Crtanje zona", "Draw zones", "done", "done"],
  ["B-DELIVERY-2", 6, "Cijena zone", "Price of a zone", "done", "done"],
  ["B-PROMO-1", 8, "Stranica akcija", "Offers page", "part", "done", ["Snižena jela vrijede svuda: još se ne bira samo online ili samo u objektu.", "Dishes on sale count everywhere: only online or only in the venue cannot be chosen yet."]],
  ["B-PROMO-2", 8, "Promo kod", "Promo code", "done", "done"],
  ["B-PROMO-3", 8, "Poruka na stranici objekta", "Message on the shop page", "done", "done"],
  ["B-LOYALTY-1", 8, "Pravila vjernosti", "Rules", "done", "done"],
  ["B-LOYALTY-2", 8, "Kartice", "Cards", "done", "done"],
  ["B-LOYALTY-3", 8, "Ručni pečat", "Stamp by hand", "done", "done"],
  ["B-LOYALTY-4", 8, "Ispravke vlasnika", "Owner corrections", "done", "done"],
  ["B-LOYALTY-5", 8, "Dnevnik aktivnosti", "Activity log", "done", "done"],
  ["B-LOYALTY-6", 8, "Upozorenja", "Warnings", "done", "done"],
  ["B-LOYALTY-7", 1, "Radnici i PIN-ovi", "Workers and PINs", "part", "part", ["Umjesto liste radnika postoje pravi nalozi s lozinkom. PIN za zajednički tablet dolazi kasnije.", "Real accounts with a password replace the list. The PIN for a shared tablet comes later."]],
  ["B-GROW-1", 8, "Link za Google recenziju", "Google review link", "done", "done", ["Radi kad je usluga „Google recenzije” u pretplati. Lične poruke čita samo vlasnik.", "Works when the service “Google reviews” is in the subscription. Only the owner reads private messages."]],
  ["B-GROW-2", 8, "Recenzije", "Reviews", "done", "done", ["Odgovor se piše jednom i ne može se promijeniti.", "A reply is written once and cannot be changed."]],
  ["B-GROW-3", 8, "Kupovina poruka", "Buy messages", "done", "done", ["Kupuje samo vlasnik, jer menadžer ne vidi Klopine cijene. Iznos ide na račun za taj mjesec.", "Only the owner buys, because managers do not see prices of Klopa. The amount goes on the invoice of that month."]],
  ["B-GROW-4", 8, "Slanje poruke", "Send a message", "done", "done", ["Šalju vlasnik i menadžer. Objekat vidi samo brojeve, a ne imena kupaca koji su dobili poruku.", "The owner and the manager send. The shop sees only numbers, not the names of customers who got the message."]],
  ["B-GROW-5", 8, "Zahtjev za plaćeno mjesto", "Ask for a paid place"],
  ["B-REPORTS-1", 8, "Izvještaji", "Reports", "part", "done", ["Radi kad je usluga „Izvještaji” u pretplati. Zadržavanje za stolom se ne vidi jer Klopa ne vodi račun stola. Poruke su u tabeli promocije, a plaćena mjesta dolaze s marketingom.", "Works when the service “Reports” is in the subscription. The time guests stay at a table is not shown, because Klopa does not keep the table bill. Messages are in the promotion table, paid places come with marketing."]],
  ["B-REPORTS-2", 8, "Izvoz", "Export", "done", "done"],
  ["B-BILLING-1", 7, "Paket i cijena", "Package and price", "done", "done"],
  ["B-BILLING-2", 7, "Zahtjev za promjenu", "Ask for a change", "done", "done"],
  ["B-BILLING-3", 7, "Fakture", "Invoices", "done", "done"],
  ["B-SETTINGS-1", 2, "Podaci o objektu", "Shop details", "done", "done"],
  ["B-SETTINGS-2", 2, "Vrste objekta i hrana", "Business types and food", "done", "done"],
  ["B-SETTINGS-3", 2, "Radno vrijeme", "Opening hours", "done", "done"],
  ["B-SETTINGS-4", 2, "Praznici", "Holidays", "done", "done"],
  ["B-SETTINGS-5", 4, "Granice čekanja", "Waiting limits", "done", "done"],
  ["B-SETTINGS-6", 4, "Obavijesti", "Notifications", "part", "done", ["Narudžbe, pozivi, rezervacije, recenzije, prijave problema i poruke koje je poslao kolega. Odgovori na zahtjeve za reklame dolaze s marketingom.", "Orders, calls, reservations, reviews, complaints and messages that a colleague sent. Answers about ads come with marketing."]],

  // Admin
  ["A-HOME-1", 2, "Pregled platforme", "Overview", "part", "done", ["Promet, prihod Klope i završene narudžbe postoje. Lista objekata je po broju izmjena, a ne po prometu. Prihod od oglasa dolazi u fazi 8.", "Turnover, Klopa's income and completed orders exist. The list of shops is by number of changes, not by turnover. Income from ads comes in phase 8."]],
  ["A-HOME-2", 4, "Sve narudžbe", "All orders", "done", "done"],
  ["A-HOME-3", 2, "Obavijesti", "Notifications", "part", "done", ["Registracije, novi objekti i kupci, zahtjevi, podsjetnici, prijave problema, loše recenzije, kupljene i poslane poruke. Zahtjevi za reklame i zloupotrebe dolaze s marketingom.", "Registrations, new shops and customers, requests, reminders, complaints, bad reviews, bought and sent messages. Requests for ads and abuse come with marketing."]],
  ["A-SHOPS-1", 2, "Lista objekata", "List of shops", "done", "done"],
  ["A-SHOPS-2", 2, "Dodavanje objekta", "Add a shop", "done", "done"],
  ["A-SHOPS-3", 2, "Odobri, odbij, suspenduj, aktiviraj", "Approve, reject, suspend, activate", "done", "done"],
  ["A-SHOPS-4", 2, "Jedan objekat", "One shop", "part", "done", ["Račun, dugovanje i mjesečno korištenje postoje. Otvaranja menija se još ne broje.", "The bill, the debt and monthly use exist. Openings of the menu are not counted yet."]],
  ["A-SHOPS-5", 2, "Uređivanje stranica objekta", "Edit the shop's own pages", "part", "done", ["Postavke, meni i dnevna ponuda. Ostale stranice dolaze s uslugama.", "Settings, menu and daily offer. The other pages come with the services."]],
  ["A-SHOPS-6", 2, "Otvori kao objekat", "Open as the shop", "done", "done"],
  ["A-SHOPS-7", 2, "Podaci o firmi", "Company data", "done", "done"],
  ["A-SETUP-1", 2, "Objava usluga", "Publish services", "part", "done", ["Usluge, vidljivost, paket, cijena i potvrda vlasnika. Ekrane za osoblje uključuje sam objekat.", "Services, visibility, package, price and the owner's agreement. The shop switches staff screens on itself."]],
  ["A-SETUP-2", 2, "Zatvaranje zahtjeva objekta", "Close a shop's request", "done", "done"],
  ["A-SETUP-3", 2, "Historija usluga", "History of services", "done", "done"],
  ["A-PACKAGE-1", 7, "Promjena paketa i dodatnih usluga", "Change package and extra services", "done", "done"],
  ["A-PACKAGE-2", 7, "Besplatno do datuma", "Free until a date", "done", "done"],
  ["A-PACKAGE-3", 7, "Dogovorene cijene", "Agreed prices", "done", "done"],
  ["A-PACKAGE-4", 7, "Odgovor na zahtjev", "Answer a request", "done", "done"],
  ["A-PACKAGE-5", 7, "Uključivanje i isključivanje funkcija", "Switch functions on or off", "part", "done", ["Dnevna ponuda, jezici menija, kasa, Google recenzije, promo kodovi, vjernost, izvještaji i poruke. Narudžbe, stolovi i rezervacije se mijenjaju u uslugama objekta. Marketing dolazi na kraju faze 8.", "Daily offer, menu languages, cash, Google reviews, promo codes, loyalty, reports and messages. Orders, tables and reservations are changed in the shop services. Marketing comes at the end of phase 8."]],
  ["A-CRM-1", 2, "Napomene", "Notes", "done", "done"],
  ["A-CRM-2", 2, "Podsjetnik", "Reminder", "done", "done"],
  ["A-INVOICES-1", 7, "Fakture mjeseca", "Invoices of a month", "done", "done"],
  ["A-INVOICES-2", 7, "Priprema i slanje", "Prepare and send", "done", "done"],
  ["A-INVOICES-3", 7, "Izmjena nacrta", "Change a draft", "done", "done"],
  ["A-INVOICES-4", 7, "Plaćeno ili nije plaćeno", "Paid or not paid", "done", "done"],
  ["A-INVOICES-5", 7, "Izvoz i štampa", "Export and print", "done", "done"],
  ["A-INVOICES-6", 7, "Cjenovnik", "Price list", "done", "done"],
  ["A-CUSTOMERS-1", 3, "Kupci", "Customers", "done", "done"],
  ["A-CUSTOMERS-2", 3, "Blokiranje ili odblokiranje", "Block or unblock", "done", "done"],
  ["A-CUSTOMERS-3", 8, "Prigovori", "Complaints", "done", "done"],
  ["A-MARKETING-1", 8, "Pregled marketinga", "Overview"],
  ["A-MARKETING-2", 8, "Zahtjevi", "Requests"],
  ["A-MARKETING-3", 8, "Pozicije", "Positions"],
  ["A-MARKETING-4", 8, "Redoslijed redova na početnoj", "Order of rows on the home page"],
  ["A-MARKETING-5", 8, "Kampanje", "Campaigns"],
  ["A-MARKETING-6", 8, "Klopini baneri", "Klopa's own banners"],
  ["A-MARKETING-7", 8, "Poruke objekata", "Messages of shops", "done", "done", ["Posebna stranica „Poruke kupcima”, dok ne bude gotov dio Marketing.", "A page of its own, “Messages”, until the part Marketing is built."]],
  ["A-MARKETING-8", 8, "Zaštita od zloupotrebe", "Protection against abuse"],
  ["A-MARKETING-9", 8, "Cijene marketinga", "Marketing prices", "part", "part", ["Postoji samo cjenovnik poruka. Cijene reklama i javljanja omiljenima dolaze s marketingom.", "Only the price list of messages exists. Prices of ads and alerts for favourites come with marketing."]],
  ["A-CATALOG-1", 2, "Liste", "Lists", "done", "done"],
  ["A-CATALOG-2", 2, "Brisanje sa liste", "Delete", "done", "done"],
  ["A-CATALOG-3", 2, "Filteri", "Filters", "done", "done"],
  ["A-SETTINGS-1", 2, "Pravila platforme", "Platform rules", "done", "done"],
  ["A-SETTINGS-2", 7, "Klopina firma", "Klopa's company", "done", "done"],
  ["A-SETTINGS-3", 7, "PDV 17%", "VAT 17%", "done", "done"],
  ["A-SETTINGS-4", 2, "Prekidači", "Switches", "part", "done", ["Odobravanje objekata i engleski. Ostali prekidači dolaze s uslugama.", "Approval of shops and English. The other switches come with the services."]],

  // Shared
  ["S-APP-1", 1, "Bosanski i engleski", "Bosnian and English", "done", "done"],
  ["S-APP-2", 1, "Prozori", "Windows", "done", "done"],
  ["S-APP-3", 1, "Promjene", "Change log", "done", "done"],
  ["S-DEMO-1", 0, "Promjena uloge", "Change role", "skip", "skip", ["Zamjenjuju je pravi nalozi.", "Real accounts replace it."]],
  ["S-DEMO-2", 0, "Vraćanje demo podataka", "Reset the demo data", "skip", "skip", ["Samo za demo.", "Only for the demo."]],
  ["S-DEMO-3", 0, "Primjeri objekata", "Examples of shops", "skip", "skip", ["Samo za demo.", "Only for the demo."]],
  ["S-DEMO-4", 0, "Pomjeranje narudžbe za jedan korak", "Move an order one step", "skip", "skip", ["Samo za demo.", "Only for the demo."]],
];

export const FUNCTIONS = LINES.map(([id, phase, bs, en, works = "no", look = works, note]) => ({ id, phase, name: [bs, en] as Two, works, look, note }));
export type Fn = (typeof FUNCTIONS)[number];

/** The four lists, by the first letter of the number. */
export const AREAS = ["C", "B", "A", "S"] as const;

/** How many are finished. A function is finished when it works and looks like the prototype. */
export function count(list: Fn[]) {
  const need = list.filter((f) => f.works !== "skip"), done = need.filter((f) => f.works === "done" && f.look === "done").length;
  const none = need.filter((f) => f.works === "no").length;
  return { all: need.length, done, part: need.length - done - none, none };
}

/** One word for a function: works and looks like the prototype, partly, not started or not needed. */
export const stateOf = (f: Fn): State => (f.works === "skip" || f.works === "no" ? f.works : f.works === "done" && f.look === "done" ? "done" : "part");

/** The text of docs/PROGRESS.md. */
export function progressPage() {
  const word = { done: "Done", part: "Partly", no: "–", skip: "Not needed" }, title = { C: "Customer website", B: "Business portal", A: "Admin portal", S: "Shared functions and demo tools" };
  const row = (name: string, c: ReturnType<typeof count>) => `| ${name} | ${c.done} | ${c.part} | ${c.none} | ${c.all} |\n`, phases = [...new Set(FUNCTIONS.map((f) => f.phase))].filter(Boolean).sort();
  return `# Progress: every function of the prototype

Do not edit this page. It is written from \`src/config/progress.ts\` with \`npm run progress\`. The same list, with search, is in the Admin portal under "Napredak".

"Works" means that it does the same as in the prototype. "Looks" means that it has the same style and arrangement. What each function does is in [docs/functions](functions/README.md).

| Phase | Done | Partly | Not started | All |
|---|---|---|---|---|
${phases.map((p) => row(String(p), count(FUNCTIONS.filter((f) => f.phase === p)))).join("")}${row("**All**", count(FUNCTIONS))}
${FUNCTIONS.length - count(FUNCTIONS).all} functions are not needed in staging and are not counted. Their note says why.
${AREAS.map((a) => `
## ${title[a]}

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
${FUNCTIONS.filter((f) => f.id[0] === a).map((f) => `| ${f.id} | ${f.name[1]} | ${f.phase || "–"} | ${word[f.works]} | ${word[f.look]} | ${f.note?.[1] ?? ""} |\n`).join("")}`).join("")}`;
}
