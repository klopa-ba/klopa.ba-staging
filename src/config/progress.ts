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
  ["C-HOME-3", 2, "Izbor grada", "Choose a town", "part", "done", ["Grad se bira iz liste i pamti. Nema prepoznavanja po adresi posjetioca.", "From a list and remembered. Not from the visitor's address."]],
  ["C-HOME-4", 2, "Vrste objekata i redovi hrane", "Business types and food rows", "done", "done"],
  ["C-HOME-5", 2, "Brzi filteri i prozor s filterima", "Quick filters and filter window", "part", "done", ["Nema: ocjena, udaljenost, vrijeme dostave i besplatna dostava. Dolaze s recenzijama i dostavom (faze 6 i 8).", "Missing: rating, distance, delivery time and free delivery. They come with reviews and delivery (phases 6 and 8)."]],
  ["C-HOME-6", 2, "Poništavanje filtera", "Clear filters", "done", "done"],
  ["C-HOME-7", 2, "Sortiranje", "Sorting", "part", "done", ["Preporučeno i najbrže. Najbolje ocijenjeno, najjeftinija dostava i najbliže traže recenzije i dostavu (faze 6 i 8).", "Recommended and fastest. Best rated, cheapest delivery and nearest need reviews and delivery (phases 6 and 8)."]],
  ["C-HOME-8", 8, "Klizni redovi", "Sliding rows"],
  ["C-HOME-9", 8, "Baneri", "Banners"],
  ["C-HOME-10", 5, "Omiljeni objekat", "Favourite shop"],
  ["C-HOME-11", 2, "Objekat van pretrage", "Shop outside the marketplace", "done", "done"],
  ["C-SHOP-1", 2, "Stranica objekta", "Shop page", "part", "part", ["Nema ocjene, obavijesti, zona i recenzija.", "No rating, notice, zones and reviews."]],
  ["C-SHOP-2", 2, "Linkovi usluga", "Service links", "part", "done", ["Rezervacije, Meni i Radno vrijeme. Dugme za ostale usluge dolazi s uslugom.", "Reservations, Menu and Opening hours. The button of another service comes with that service."]],
  ["C-SHOP-3", 2, "Samo meni", "Menu only", "done", "done"],
  ["C-SHOP-4", 2, "Pretraga menija", "Search the menu", "done", "done"],
  ["C-SHOP-5", 2, "Skok na kategoriju", "Jump to a category", "done", "done"],
  ["C-SHOP-6", 2, "Jezik menija", "Menu language", "done", "done"],
  ["C-SHOP-7", 2, "Preporučena jela", "Recommended dishes", "done", "done"],
  ["C-SHOP-8", 2, "Stranica dnevne ponude", "Daily offer page", "done", "done"],
  ["C-SHOP-9", 2, "Dijeljenje objekta", "Share the shop", "done", "done"],
  ["C-SHOP-10", 2, "Zatvoreno ili pauzirano", "Closed or paused", "part", "done", ["Radno vrijeme i neradni dani rade. Pauza usluge dolazi s rezervacijama i narudžbama (faze 3 i 4).", "Opening hours and holidays work. Pausing a service comes with reservations and orders (phases 3 and 4)."]],
  ["C-SHOP-11", 6, "Zone dostave", "Delivery zones"],
  ["C-SHOP-12", 8, "Recenzije", "Reviews"],
  ["C-SHOP-13", 8, "Javni promo kodovi", "Public promo codes"],
  ["C-DISH-1", 2, "Prozor jela", "Dish window", "done", "done"],
  ["C-DISH-2", 4, "Veličine i dodaci", "Sizes and extras"],
  ["C-DISH-3", 4, "Uklanjanje sastojaka", "Remove ingredients"],
  ["C-DISH-4", 4, "Napomena za jelo", "Note for a dish"],
  ["C-DISH-5", 4, "Količina", "Quantity"],
  ["C-DISH-6", 4, "Dodavanje u korpu", "Add to cart"],
  ["C-CART-1", 4, "Korpa", "Cart"],
  ["C-CART-2", 4, "Promjena količine, pražnjenje korpe", "Change quantity, empty the cart"],
  ["C-CART-3", 5, "Dostava ili preuzimanje", "Delivery or pickup"],
  ["C-CART-4", 8, "Promo kod", "Promo code"],
  ["C-CART-5", 8, "Korištenje nagrade", "Use a loyalty reward"],
  ["C-CHECKOUT-1", 5, "Narudžba na jednoj stranici", "One-page order"],
  ["C-CHECKOUT-2", 5, "Što prije ili kasnije", "As soon as possible or later"],
  ["C-CHECKOUT-3", 5, "Potreban kusur", "Change needed"],
  ["C-CHECKOUT-4", 4, "Provjera cijene prije slanja", "Price check before sending"],
  ["C-CHECKOUT-5", 5, "Razlozi odbijanja", "Refusals"],
  ["C-ORDER-1", 5, "Praćenje narudžbe", "Follow an order"],
  ["C-ORDER-2", 5, "Otkazivanje narudžbe", "Cancel an order"],
  ["C-ORDER-3", 5, "Odbijena narudžba", "Declined order"],
  ["C-ORDER-4", 5, "Moje narudžbe", "My orders"],
  ["C-ORDER-5", 5, "Ponovi narudžbu", "Order again"],
  ["C-ORDER-6", 8, "Pisanje recenzije", "Write a review"],
  ["C-ORDER-7", 8, "Prigovor", "Complaint"],
  ["C-TABLE-1", 4, "Skeniranje koda na stolu", "Scan a table code"],
  ["C-TABLE-2", 4, "Sesija za stolom", "Table session"],
  ["C-TABLE-3", 4, "Pozovi konobara ili zatraži račun", "Call the waiter or ask for the bill"],
  ["C-TABLE-4", 4, "Slanje narudžbe konobaru", "Send an order to the waiter"],
  ["C-TABLE-5", 4, "Status zahtjeva", "Request status"],
  ["C-RESERVE-1", 3, "Rezervacija", "Reserve", "done", "done"],
  ["C-RESERVE-2", 3, "Rezervacija bez naloga", "Reserve without an account", "done", "done"],
  ["C-RESERVE-3", 3, "Izbor dijela ili stola", "Choose an area or a table", "done", "done"],
  ["C-RESERVE-4", 3, "Velika grupa", "Large group", "done", "done"],
  ["C-RESERVE-5", 3, "Moje rezervacije", "My reservations", "part", "done", ["Odgovor objekta gost vidi na ovoj stranici. Poruka mu još ne stiže, to dolazi s porukama u fazi 8.", "The guest sees the answer on this page. No message is sent yet, that comes with messages in phase 8."]],
  ["C-RESERVE-6", 3, "Promjena rezervacije", "Change a reservation", "done", "done"],
  ["C-RESERVE-7", 3, "Otkazivanje rezervacije", "Cancel a reservation", "done", "done"],
  ["C-RESERVE-8", 3, "Ograničenja", "Limits", "done", "done"],
  ["C-ACCOUNT-1", 5, "Prijava preko Googlea", "Sign in with Google"],
  ["C-ACCOUNT-2", 5, "Prijava kodom iz emaila", "Sign in with an email code"],
  ["C-ACCOUNT-3", 5, "Prva prijava", "First sign-in"],
  ["C-ACCOUNT-4", 5, "Odjava", "Sign out"],
  ["C-ACCOUNT-5", 5, "Profil", "Profile"],
  ["C-ACCOUNT-6", 8, "Ponude uključene ili isključene", "Offers on or off"],
  ["C-ACCOUNT-7", 6, "Adrese", "Addresses"],
  ["C-LOYALTY-1", 8, "Kartica vjernosti", "Loyalty card"],
  ["C-LOYALTY-2", 8, "Ocijeni objekat", "Rate the shop"],
  ["C-LOYALTY-3", 5, "Obavijesti", "Notifications"],
  ["C-LOYALTY-4", 8, "Isključivanje jednog objekta", "Turn off one shop"],
  ["C-PARTNER-1", 2, "Obrazac za registraciju", "Registration form", "done", "done"],

  // Business
  ["B-HOME-1", 4, "Početna objekta", "Home page", "part", "part", ["Pokazuje meni, dnevnu ponudu i radno vrijeme. Nema narudžbi i rezervacija.", "Shows the menu, daily offer and hours. No orders and reservations."]],
  ["B-HOME-2", 1, "Izbor objekta", "Choose the shop", "done", "done"],
  ["B-HOME-3", 1, "Meni na telefonu", "Menu on a phone", "done", "done"],
  ["B-HOME-4", 4, "Primanje narudžbi uključeno ili isključeno", "Accept orders on or off"],
  ["B-HOME-5", 3, "Pauziranje jedne usluge", "Pause one service", "part", "done", ["Pauziraju se rezervacije. Ostale usluge dobiju isto dugme kad budu napravljene.", "Reservations can be paused. The other services get the same button when they are built."]],
  ["B-SERVICES-1", 2, "Stranica usluga", "Services page", "part", "done", ["Usluge, link i historija. Nema ekrana za osoblje.", "Services, link and history. No staff screens."]],
  ["B-SERVICES-2", 2, "Zahtjev za druge usluge", "Ask for other services", "done", "done"],
  ["B-SERVICES-3", 2, "Pretraga ili direktan link", "Marketplace or direct link", "done", "done"],
  ["B-SERVICES-4", 2, "Linkovi i QR kodovi po usluzi", "Links and QR codes per service", "part", "done", ["Za meni i dnevnu ponudu. Ostale dolaze s uslugama.", "For the menu and the daily offer. The others come with their services."]],
  ["B-SERVICES-5", 7, "Funkcija koja je isključena", "A function that is off"],
  ["B-SERVICES-6", 4, "Dodatni ekrani za osoblje", "Optional staff screens"],
  ["B-MENU-1", 2, "Stranica menija", "Menu page", "done", "done"],
  ["B-MENU-2", 2, "Izmjena uživo ili u nacrtu", "Edit live or prepare a draft", "done", "done"],
  ["B-MENU-3", 2, "Kategorije", "Categories", "done", "done"],
  ["B-MENU-4", 2, "Jelo", "Dish", "done", "done"],
  ["B-MENU-5", 2, "Jelo dostupno ili rasprodano", "Dish available or sold out", "done", "done"],
  ["B-MENU-6", 2, "Stara cijena", "Old price", "part", "done", ["Radi s pravilom od 30 dana. Izbor online ili u objektu dolazi s naručivanjem (faza 4).", "Works with the 30-day rule. Online or in the shop comes with ordering (phase 4)."]],
  ["B-MENU-7", 2, "Alergeni i oznake", "Allergens and labels", "done", "done"],
  ["B-MENU-8", 4, "Sastojci koji se mogu ukloniti", "Ingredients that can be removed"],
  ["B-MENU-9", 4, "Grupe opcija", "Option groups"],
  ["B-MENU-10", 2, "Brisanje jela", "Delete a dish", "done", "done"],
  ["B-DAILY-1", 2, "Dnevna ponuda", "Daily offer", "done", "done"],
  ["B-LANGUAGES-1", 2, "Jezici", "Languages", "done", "done"],
  ["B-LANGUAGES-2", 2, "Prevođenje", "Translate", "done", "done"],
  ["B-ORDERS-1", 4, "Tabla narudžbi", "Order board"],
  ["B-ORDERS-2", 4, "Zvuk nove narudžbe", "New order sound"],
  ["B-ORDERS-3", 4, "Izbor zvukova", "Choice of sounds"],
  ["B-ORDERS-4", 4, "Prihvatanje", "Accept"],
  ["B-ORDERS-5", 4, "Sljedeći korak", "Next step"],
  ["B-ORDERS-6", 4, "Kratki ili puni koraci", "Short or full steps"],
  ["B-ORDERS-7", 4, "Automatski završetak", "Automatic completion"],
  ["B-ORDERS-8", 4, "Još pet minuta", "Five more minutes"],
  ["B-ORDERS-9", 4, "Odbijanje", "Decline"],
  ["B-ORDERS-10", 5, "Gost nije došao", "Did not come"],
  ["B-ORDERS-11", 5, "Ispravka završene narudžbe", "Correct a completed order"],
  ["B-ORDERS-12", 4, "Boje čekanja", "Waiting colours"],
  ["B-ORDERS-13", 4, "Štampanje listića za kuhinju", "Print a kitchen ticket"],
  ["B-ORDERS-14", 0, "Probna narudžba", "Test order", "skip", "skip", ["Samo za demo.", "Only for the demo."]],
  ["B-REQUESTS-1", 4, "Prihvatanje zahtjeva", "Accept a request"],
  ["B-REQUESTS-2", 4, "Odbijanje zahtjeva", "Decline a request"],
  ["B-REQUESTS-3", 4, "Još vremena, gotovo", "More time, done"],
  ["B-REQUESTS-4", 4, "Ispravka završenog zahtjeva", "Correct a finished request"],
  ["B-REQUESTS-5", 4, "Podsjetnik i jače upozorenje", "Reminder and stronger alert"],
  ["B-REQUESTS-6", 4, "Potvrda završenog zahtjeva", "Confirm a finished request"],
  ["B-CASH-1", 5, "Novac primljen", "Money received"],
  ["B-CASH-2", 5, "Poništavanje primljenog novca", "Take back \"money received\""],
  ["B-CASH-3", 5, "Stranica gotovine", "Cash page"],
  ["B-CASH-4", 5, "Zaključivanje dana", "Close the day"],
  ["B-ENTRY-1", 4, "Nova narudžba osoblja", "New order by staff"],
  ["B-ENTRY-2", 6, "Adresa na mapi", "Address on the map"],
  ["B-ENTRY-3", 8, "Promo kod", "Promo code"],
  ["B-STAFF-1", 4, "Konobar", "Waiter", "part", "no", ["Ima svoj nalog i vidi samo svoj objekat. Nema svog ekrana.", "Has an account and sees only one shop. No own screen yet."]],
  ["B-STAFF-2", 4, "Kuhinja", "Kitchen", "part", "no", ["Ima svoj nalog. Nema svog ekrana.", "Has an account. No own screen yet."]],
  ["B-STAFF-3", 6, "Vozač", "Driver", "part", "no", ["Ima svoj nalog. Nema svog ekrana.", "Has an account. No own screen yet."]],
  ["B-STAFF-4", 6, "Dodjela vozača", "Assign a driver"],
  ["B-STAFF-5", 6, "Neuspjela dostava", "Failed delivery"],
  ["B-HISTORY-1", 4, "Pretraga i filteri narudžbi", "Search and filters"],
  ["B-HISTORY-2", 4, "Detalji narudžbe", "Order details"],
  ["B-HISTORY-3", 4, "Interna napomena", "Internal note"],
  ["B-HISTORY-4", 4, "Štampanje računa", "Print a receipt"],
  ["B-RESERVATIONS-1", 3, "Stranica rezervacija", "Reservations page", "done", "done"],
  ["B-RESERVATIONS-2", 3, "Potvrda ili odbijanje", "Confirm or decline", "part", "done", ["Gost vidi razlog pod „Moje rezervacije”. Obavještenje još ne stiže.", "The guest sees the reason under “My reservations”. No notification is sent yet."]],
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
  ["B-TABLES-1", 4, "Dodavanje stolova", "Add tables"],
  ["B-TABLES-2", 4, "Promjena ili brisanje stola", "Change or delete a table"],
  ["B-TABLES-3", 4, "Novi QR kod", "New QR code"],
  ["B-TABLES-4", 4, "Štampanje QR kodova", "Print QR codes"],
  ["B-TABLES-5", 4, "Pravila za QR narudžbe", "Rules for QR orders"],
  ["B-TABLES-6", 4, "Račun stola", "Table bill"],
  ["B-TABLES-7", 4, "Nova narudžba sa stola", "New order from a table"],
  ["B-TABLES-8", 4, "Narudžbe jednog stola na tabli", "Orders of one table on the board"],
  ["B-TABLES-9", 4, "Stolovi uživo ili postavke", "Live tables or setup"],
  ["B-DELIVERY-1", 6, "Crtanje zona", "Draw zones"],
  ["B-DELIVERY-2", 6, "Cijena zone", "Price of a zone"],
  ["B-PROMO-1", 8, "Stranica akcija", "Offers page"],
  ["B-PROMO-2", 8, "Promo kod", "Promo code"],
  ["B-PROMO-3", 8, "Poruka na stranici objekta", "Message on the shop page"],
  ["B-LOYALTY-1", 8, "Pravila vjernosti", "Rules"],
  ["B-LOYALTY-2", 8, "Kartice", "Cards"],
  ["B-LOYALTY-3", 8, "Ručni pečat", "Stamp by hand"],
  ["B-LOYALTY-4", 8, "Ispravke vlasnika", "Owner corrections"],
  ["B-LOYALTY-5", 8, "Dnevnik aktivnosti", "Activity log"],
  ["B-LOYALTY-6", 8, "Upozorenja", "Warnings"],
  ["B-LOYALTY-7", 1, "Radnici i PIN-ovi", "Workers and PINs", "part", "part", ["Umjesto liste radnika postoje pravi nalozi s lozinkom. PIN za zajednički tablet dolazi kasnije.", "Real accounts with a password replace the list. The PIN for a shared tablet comes later."]],
  ["B-GROW-1", 8, "Link za Google recenziju", "Google review link"],
  ["B-GROW-2", 8, "Recenzije", "Reviews"],
  ["B-GROW-3", 8, "Kupovina poruka", "Buy messages"],
  ["B-GROW-4", 8, "Slanje poruke", "Send a message"],
  ["B-GROW-5", 8, "Zahtjev za plaćeno mjesto", "Ask for a paid place"],
  ["B-REPORTS-1", 8, "Izvještaji", "Reports"],
  ["B-REPORTS-2", 8, "Izvoz", "Export"],
  ["B-BILLING-1", 7, "Paket i cijena", "Package and price"],
  ["B-BILLING-2", 7, "Zahtjev za promjenu", "Ask for a change"],
  ["B-BILLING-3", 7, "Fakture", "Invoices"],
  ["B-SETTINGS-1", 2, "Podaci o objektu", "Shop details", "done", "done"],
  ["B-SETTINGS-2", 2, "Vrste objekta i hrana", "Business types and food", "done", "done"],
  ["B-SETTINGS-3", 2, "Radno vrijeme", "Opening hours", "done", "done"],
  ["B-SETTINGS-4", 2, "Praznici", "Holidays", "done", "done"],
  ["B-SETTINGS-5", 4, "Granice čekanja", "Waiting limits"],
  ["B-SETTINGS-6", 4, "Obavijesti", "Notifications"],

  // Admin
  ["A-HOME-1", 2, "Pregled platforme", "Overview", "part", "done", ["Broji ono što postoji. Narudžbe, promet i kupci dolaze s uslugama.", "Counts what exists. Orders, revenue and customers come with the services."]],
  ["A-HOME-2", 4, "Sve narudžbe", "All orders"],
  ["A-HOME-3", 2, "Obavijesti", "Notifications", "part", "done", ["Registracije, novi objekti, zahtjevi i podsjetnici. Ostale vrste dolaze s uslugama.", "Registrations, new shops, requests and reminders. The other kinds come with the services."]],
  ["A-SHOPS-1", 2, "Lista objekata", "List of shops", "part", "done", ["Nema filtera po paketu, jer paketi dolaze u fazi 7.", "No filter by package, because packages come in phase 7."]],
  ["A-SHOPS-2", 2, "Dodavanje objekta", "Add a shop", "done", "done"],
  ["A-SHOPS-3", 2, "Odobri, odbij, suspenduj, aktiviraj", "Approve, reject, suspend, activate", "done", "done"],
  ["A-SHOPS-4", 2, "Jedan objekat", "One shop", "part", "done", ["Nema računa i mjesečnog korištenja.", "No bill and monthly use."]],
  ["A-SHOPS-5", 2, "Uređivanje stranica objekta", "Edit the shop's own pages", "part", "done", ["Postavke, meni i dnevna ponuda. Ostale stranice dolaze s uslugama.", "Settings, menu and daily offer. The other pages come with the services."]],
  ["A-SHOPS-6", 2, "Otvori kao objekat", "Open as the shop", "done", "done"],
  ["A-SHOPS-7", 2, "Podaci o firmi", "Company data", "done", "done"],
  ["A-SETUP-1", 2, "Objava usluga", "Publish services", "part", "done", ["Usluge, vidljivost i potvrda vlasnika. Nema cijene i ekrana za osoblje.", "Services, visibility and the owner's agreement. No price and staff screens."]],
  ["A-SETUP-2", 2, "Zatvaranje zahtjeva objekta", "Close a shop's request", "done", "done"],
  ["A-SETUP-3", 2, "Historija usluga", "History of services", "done", "done"],
  ["A-PACKAGE-1", 7, "Promjena paketa i dodatnih usluga", "Change package and extra services"],
  ["A-PACKAGE-2", 7, "Besplatno do datuma", "Free until a date"],
  ["A-PACKAGE-3", 7, "Dogovorene cijene", "Agreed prices"],
  ["A-PACKAGE-4", 7, "Odgovor na zahtjev", "Answer a request"],
  ["A-PACKAGE-5", 7, "Uključivanje i isključivanje funkcija", "Switch functions on or off"],
  ["A-CRM-1", 2, "Napomene", "Notes", "done", "done"],
  ["A-CRM-2", 2, "Podsjetnik", "Reminder", "done", "done"],
  ["A-INVOICES-1", 7, "Fakture mjeseca", "Invoices of a month"],
  ["A-INVOICES-2", 7, "Priprema i slanje", "Prepare and send"],
  ["A-INVOICES-3", 7, "Izmjena nacrta", "Change a draft"],
  ["A-INVOICES-4", 7, "Plaćeno ili nije plaćeno", "Paid or not paid"],
  ["A-INVOICES-5", 7, "Izvoz i štampa", "Export and print"],
  ["A-INVOICES-6", 7, "Cjenovnik", "Price list"],
  ["A-CUSTOMERS-1", 3, "Kupci", "Customers", "part", "done", ["Narudžbe dolaze s fazama 4 do 6. Do tada je kupac rizičan od 3 rezervacije na koje nije došao.", "Orders come with phases 4 to 6. Until then a customer is risky from 3 missed reservations."]],
  ["A-CUSTOMERS-2", 3, "Blokiranje ili odblokiranje", "Block or unblock", "done", "done"],
  ["A-CUSTOMERS-3", 8, "Prigovori", "Complaints"],
  ["A-MARKETING-1", 8, "Pregled marketinga", "Overview"],
  ["A-MARKETING-2", 8, "Zahtjevi", "Requests"],
  ["A-MARKETING-3", 8, "Pozicije", "Positions"],
  ["A-MARKETING-4", 8, "Redoslijed redova na početnoj", "Order of rows on the home page"],
  ["A-MARKETING-5", 8, "Kampanje", "Campaigns"],
  ["A-MARKETING-6", 8, "Klopini baneri", "Klopa's own banners"],
  ["A-MARKETING-7", 8, "Poruke objekata", "Messages of shops"],
  ["A-MARKETING-8", 8, "Zaštita od zloupotrebe", "Protection against abuse"],
  ["A-MARKETING-9", 8, "Cijene marketinga", "Marketing prices"],
  ["A-CATALOG-1", 2, "Liste", "Lists", "done", "done"],
  ["A-CATALOG-2", 2, "Brisanje sa liste", "Delete", "done", "done"],
  ["A-CATALOG-3", 2, "Filteri", "Filters", "done", "done"],
  ["A-SETTINGS-1", 2, "Pravila platforme", "Platform rules", "part", "done", ["Pravila se čuvaju, a primjenjuju se kad dođu rezervacije, narudžbe i dostava.", "The rules are saved, and are used when reservations, orders and delivery arrive."]],
  ["A-SETTINGS-2", 7, "Klopina firma", "Klopa's company"],
  ["A-SETTINGS-3", 7, "PDV 17%", "VAT 17%"],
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
${FUNCTIONS.length - count(FUNCTIONS).all} functions are only for the demo and are not counted.
${AREAS.map((a) => `
## ${title[a]}

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
${FUNCTIONS.filter((f) => f.id[0] === a).map((f) => `| ${f.id} | ${f.name[1]} | ${f.phase || "–"} | ${word[f.works]} | ${word[f.look]} | ${f.note?.[1] ?? ""} |\n`).join("")}`).join("")}`;
}
