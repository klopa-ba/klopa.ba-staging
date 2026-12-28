type Change = { area: "web" | "business" | "admin"; bs: string; en: string };

/** The number of a version is counted from the oldest one, and suggestions keep it. So only add at the top, and never remove or move a version. */
export const versionAt = (index: number) => CHANGES.length - index;

/** What colleagues can see or use after each update. The newest one goes first. Write for people who do not read code. */
export const CHANGES: { date: string; title: [string, string]; items: Change[] }[] = [
  {
    date: "2026-12-28",
    title: ["Novi objekat: Zlatna Kasika", "New shop: Zlatna Kasika"],
    items: [
      { area: "web", bs: "Restoran Zlatna Kasika u Tuzli je na početnoj stranici, s menijem od 25 kategorija i 277 artikala na bosanskom i engleskom. Pizza, ćevapi, voda i točeno pivo imaju veličine, a čaj, cappuccino i palačinci izbor okusa ili punjenja.", en: "The restaurant Zlatna Kasika in Tuzla is on the home page, with a menu of 25 categories and 277 items in Bosnian and English. Pizza, ćevapi, water and draught beer have sizes, and tea, cappuccino and pancakes a choice of flavour or filling." },
      { area: "business", bs: "Zlatna Kasika pripada firmi Test Roma d.o.o., pa je vlasnik te firme odmah vidi među svojim objektima. Zasad ima samo digitalni meni, bez radnog vremena i alergena.", en: "Zlatna Kasika belongs to Test Roma d.o.o., so the owner of that company sees it at once among the shops. For now it has only the digital menu, without opening hours and allergens." },
      { area: "business", bs: "U postavkama svaki objekat može upisati svoj Instagram i Facebook. Gost ih vidi pored telefona.", en: "In the settings every shop can enter its Instagram and Facebook. Guests see them beside the phone number." },
      { area: "admin", bs: "Admin može promijeniti Instagram i Facebook objekta na stranici s podacima objekta.", en: "Admin can change the Instagram and Facebook of a shop on the page with the data of the shop." },
    ],
  },
  {
    date: "2026-12-28",
    title: ["Newsletter", "Newsletter"],
    items: [
      { area: "admin", bs: "Marketing ima novu karticu „Newsletter”. Napišete nacrt na bosanskom, po želji i na engleskom, pošaljete probu u test inbox i onda ga pošaljete svima koji su pristali. Najviše 60 emailova za 24 sata, a ostatak nastavite sutra.", en: "Marketing has a new tab “Newsletter”. You write a draft in Bosnian, and in English if you like, send a test to the test inbox and then send it to everybody who agreed. At most 60 emails in 24 hours, and you continue the rest tomorrow." },
      { area: "web", bs: "Kupac može uključiti Klopin newsletter pri prvoj prijavi ili u profilu. Niko nije uključen unaprijed. To je odvojeno od ponuda objekata u aplikaciji.", en: "A customer can switch on the Klopa newsletter at the first sign-in or in the profile. Nobody is switched on in advance. It is separate from the offers of shops inside the app." },
      { area: "web", bs: "Svaki newsletter ima link za odjavu, koji radi bez prijave. Zasad stiže samo u zajednički test inbox.", en: "Every newsletter has a link to unsubscribe, which works without signing in. For now it arrives only in the shared test inbox." },
    ],
  },
  {
    date: "2026-12-28",
    title: ["Zaboravljena lozinka", "Forgotten password"],
    items: [
      { area: "business", bs: "Vlasnici i osoblje na stranici „Moja lozinka” mogu dodati svoj email i potvrditi ga kodom. Ako zaborave lozinku, na prijavi izaberu „Zaboravljena lozinka?” i na taj email dobiju kod za novu.", en: "On the page “My password” owners and staff can add their email and confirm it with a code. If they forget the password, they choose “Forgot your password?” on the sign-in page and get a code for a new one at that email." },
      { area: "business", bs: "Nova lozinka preko koda odjavljuje sve uređaje i vidi se u aktivnostima. Kad vlasnik ili Klopa nekome postavi novu lozinku, ta osoba ponovo potvrđuje svoj email.", en: "A new password with a code signs out all devices and appears in the activity. When the owner or Klopa sets a new password for somebody, that person confirms their email again." },
      { area: "web", bs: "Kupac bez Google računa može postaviti lozinku, pri prvoj prijavi ili kasnije u profilu. Nije obavezna. Profil s lozinkom više se ne otvara kodom s ekrana, a za zaboravljenu lozinku kod stiže emailom.", en: "A customer without Google can set a password, at the first sign-in or later in the profile. It is optional. A profile with a password no longer opens with the code on the screen, and the code for a forgotten password comes by email." },
      { area: "web", bs: "Zasad ovi emailovi stižu samo u zajednički test inbox. Profil s izmišljenim emailom zato ne može dobiti kod za novu lozinku.", en: "For now these emails arrive only in the shared test inbox. So a profile with an invented email cannot get a code for a new password." },
    ],
  },
  {
    date: "2026-12-28",
    title: ["Emailovi o narudžbama i rezervacijama", "Emails about orders and reservations"],
    items: [
      { area: "web", bs: "Kad objekat prihvati narudžbu za preuzimanje ili dostavu, gost dobije jedan email kao potvrdu: jela, očekivano vrijeme i iznos za platiti. Ako je objekat odbije, dobije email s razlogom. Sve ostalo prati u aplikaciji, bez novih emailova.", en: "When the venue accepts a pickup or delivery order, the guest gets one email as a receipt: the dishes, the expected time and the amount to pay. If the venue declines it, the email gives the reason. Everything else is followed in the app, without more emails." },
      { area: "web", bs: "Kod za prijavu je opet kod svih na ekranu i više se ne šalje emailom. Zasad emailovi stižu samo u zajednički test inbox.", en: "The sign-in code is on the screen again for everybody and is no longer sent by email. For now emails arrive only in the shared test inbox." },
      { area: "web", bs: "U formi za rezervaciju gost može upisati email. Na njega dobije odgovor objekta: potvrđeno ili nije moguće, s razlogom. Objekat tu adresu ne vidi, a briše se 30 dana poslije posjete.", en: "In the reservation form a guest can enter an email and gets the answer of the venue there: confirmed or not possible, with the reason. The venue does not see the address, and it is deleted 30 days after the visit." },
    ],
  },
  {
    date: "2026-12-28",
    title: ["Prvi pravi emailovi", "The first real emails"],
    items: [
      { area: "web", bs: "Ko se prijavi adresom zajedničkog test inboxa, kod dobije pravim emailom, a ne na ekranu. Za izmišljene adrese kod je i dalje na ekranu. Radi kad vlasnici povežu servis Resend.", en: "Whoever signs in with the address of the shared test inbox gets the code in a real email and not on the screen. For invented addresses the code stays on the screen. It works once the owners connect the service Resend." },
    ],
  },
  {
    date: "2026-12-28",
    title: ["Narudžbe uživo na telefonu", "Live orders on a phone"],
    items: [
      { area: "business", bs: "Na telefonu su statusi jedan ispod drugog, a narudžbe svakog statusa se listaju lijevo i desno. Najnovija je prva lijevo. Kartica ima broj, sto (plavo), preuzimanje (žuto) ili dostavu (crveno), broj jela, koliko narudžba čeka i za koliko je gotova.", en: "On a phone the statuses are one below the other, and you swipe left and right through the orders of each one. The newest is the first on the left. A card has the number, the table (blue), pickup (yellow) or delivery (red), how many dishes, how long the order waits and in how many minutes it is ready." },
      { area: "business", bs: "Statusi na telefonu imaju boju i sliku: novo je crveno, u toku žuto, završeno zeleno. Završeno pokazuje posljednjih 10 preuzimanja i dostava, a neplaćene imaju dugme za potvrdu naplate na kartici.", en: "On a phone the statuses have a colour and a picture: new is red, in progress yellow, completed green. Completed shows the last 10 pickups and deliveries, and the unpaid ones have a button on the card to confirm the payment." },
      { area: "business", bs: "Poziv konobaru i zahtjev za račun su završeni čim ih neko preuzme. Više nema drugog dodira na „Gotovo”.", en: "A call for a waiter and a request for the bill are finished as soon as somebody takes them. There is no second tap on “Done” any more." },
      { area: "business", bs: "Dodir otvara cijelu narudžbu. Osoblje je prvo provjeri, izabere vrijeme i tada je prihvati ili odbije. Isti prozor vodi narudžbu na sljedeći korak.", en: "A tap opens the whole order. The staff checks it first, chooses the time and then accepts or declines it. The same window moves the order to the next step." },
      { area: "business", bs: "Nova stranica „Nedavne narudžbe” pokazuje narudžbe od danas i jučer sa zbirom završenih. Otvara se s telefona, na stranici „Narudžbe uživo”.", en: "The new page “Recent orders” shows the orders of today and yesterday with the total of the completed ones. Open it on a phone, from “Live orders”." },
      { area: "business", bs: "Zvukovi i način rada su na telefonu iza prvog dugmeta lijevo, sa zupčanikom. I filteri sada imaju slike. Na računaru i tabletu kolone ostaju iste.", en: "On a phone the sounds and the way of working are behind the first button on the left, with a cog wheel. The filters have pictures now, too. On a computer and a tablet the columns stay the same." },
    ],
  },
  {
    date: "2026-12-26",
    title: ["Komentari i obavještenja na prijedlozima", "Comments and notifications on suggestions"],
    items: [
      { area: "admin", bs: "Tabela „Prijedlozi” ima kolonu „Komentari”: broj komentara, ko je zadnji pisao i kada. Crveno „novih: 2” znači da te komentare još niste pročitali. Klik otvara razgovor.", en: "The table “Suggestions” has a column “Comments”: how many there are, who wrote last and when. Red “new: 2” means that you have not read them yet. A click opens the conversation." },
      { area: "admin", bs: "Zvonce javlja novi prijedlog, novi komentar i novi status. Klik otvara baš taj prijedlog. Za ono što sami uradite nema obavještenja, zato svako treba svoj Admin nalog.", en: "The bell tells about a new suggestion, a new comment and a new status. A click opens that suggestion. There is none for your own work, so everybody needs an own Admin account." },
      { area: "admin", bs: "Prozor prijedloga ima tri dijela: „Komentari”, „Detalji” i „Historija”. Komentari izgledaju kao razgovor, a novi su označeni.", en: "The window of a suggestion has three parts: “Comments”, “Details” and “History”. Comments look like a conversation, and new ones are marked." },
      { area: "admin", bs: "Dugme „Novi komentari” pokazuje samo prijedloge s nepročitanim komentarima. Prvi je onaj na kojem se zadnje nešto desilo, a redoslijed možete promijeniti.", en: "The button “New comments” shows only suggestions with unread comments. The one with the last activity comes first, and you can change the order." },
      { area: "admin", bs: "Otvorena Admin stranica sama provjerava novosti svake minute.", en: "An open Admin page looks for news by itself every minute." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Jednostavnija stranica objekta", "A simpler shop page"],
    items: [
      { area: "web", bs: "Dostavu ili preuzimanje birate u korpi. Na stranici objekta zone dostave sada se vide odmah na karti, bez otvaranja prozora.", en: "Choose delivery or pickup in the cart. Delivery zones now appear directly on the shop page map, without opening a window." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Zvonce otvara prozorčić", "The bell opens a small window"],
    items: [
      { area: "web", bs: "Klik na zvonce otvara prozorčić sa zadnjih 8 obavještenja. Na dnu je dugme „Pogledaj sva obavještenja”.", en: "A click on the bell opens a small window with the last 8 notifications. At the bottom is the button “See all notifications”." },
      { area: "business", bs: "Isti prozorčić ima i objekat, za svaki objekat posebno. Klik na obavještenje vodi pravo na narudžbu, rezervaciju ili recenziju.", en: "A shop has the same window, separate for each shop. A click on a notification goes straight to the orders, reservations or reviews." },
      { area: "admin", bs: "Isti prozorčić ima i Admin. Ako ima više od 8 novih, piše koliko ih još ima, a broj na zvoncu ostaje dok ne otvorite sva obavještenja.", en: "Admin has the same window. When there are more than 8 new ones, it says how many are left, and the number on the bell stays until you open all notifications." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Izbor objekata i zajednički izvještaj", "Choice of shops and a combined report"],
    items: [
      { area: "business", bs: "Na stranici „Moji objekti” objekti se sada biraju kućicama. Označite sve ili samo neke, npr. drugi i četvrti, i svi brojevi su zbir označenih.", en: "On the page “My shops” you now choose shops with tick boxes. Tick all or only some, e.g. the second and the fourth, and all numbers are the total of the ticked ones." },
      { area: "business", bs: "Za izabrane objekte zajedno vide se i promet po danima ili satima, kada stižu narudžbe, top 10 jela i posjete menija. Objekat za to treba uslugu „Izvještaji”.", en: "For the chosen shops together you also see sales by day or hour, when orders come in, the top 10 dishes and menu visits. A shop needs the service “Reports” for this." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Prijedlozi izmjena u tabeli", "Change suggestions in a table"],
    items: [
      { area: "admin", bs: "Stranica „Prijedlozi” je sada tabela s kolonama: broj, prijedlog, strana, vrsta, prioritet, status i ko ga je poslao. Dugme „Detalji” otvara sve ostalo, a kućice za označavanje su ostale u svakom redu.", en: "The page “Suggestions” is now a table with columns: number, suggestion, side, type, priority, status and who sent it. The button “Details” opens the rest, and every row still has its tick box." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Duži prijedlozi, povezani s promjenama", "Longer suggestions, connected with the changes"],
    items: [
      { area: "admin", bs: "Opis, razlog, napomena i komentar prijedloga sada mogu imati do 10.000 znakova, a polje raste dok pišete.", en: "The description, reason, note and comment of a suggestion can now have up to 10,000 characters, and the field grows while you write." },
      { area: "admin", bs: "Kad prijedlog označite kao „Urađeno”, birate verziju u kojoj je urađen. Najnovija je već izabrana.", en: "When you mark a suggestion as “Done”, you choose the version in which it was done. The newest one is already chosen." },
      { area: "admin", bs: "Stranica „Promjene” uz svaku verziju pokazuje urađene prijedloge, a klik na broj otvara prijedlog.", en: "The page “Changes” shows the suggestions done in each version, and a click on the number opens the suggestion." },
      { area: "web", bs: "Sijalica za prijedloge prima isto tako dug opis.", en: "The light bulb for suggestions takes the same long description." },
      { area: "business", bs: "Sijalica za prijedloge prima isto tako dug opis.", en: "The light bulb for suggestions takes the same long description." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Zbirni pregled firme za svaki mjesec", "Company overview for every month"],
    items: [
      { area: "admin", bs: "Nova stranica „Zbirni pregled” pokazuje sve objekte firme zajedno, po mjesecima, za posljednje dvije godine. Uvijek je dostupna, i kad su računi već poslani svakom objektu posebno.", en: "The new page “Company overview” shows all shops of a company together, by month, for the last two years. It is always there, also when separate invoices were already sent." },
      { area: "admin", bs: "Pregled se može štampati ili sačuvati kao PDF. Nema broj i nije račun, ali navodi račune tog mjeseca i njihov status.", en: "The overview can be printed or saved as a PDF. It has no number and is not an invoice, but lists the invoices of that month and their status." },
      { area: "admin", bs: "Štampani račun je sada na jednoj bijeloj stranici, bez prazne druge stranice.", en: "A printed invoice is now on one white page, without an empty second page." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Jasniji zajednički računi i nazivi firmi", "Clearer shared invoices and names of companies"],
    items: [
      { area: "admin", bs: "Na vrhu stranice „Računi” su firme s više objekata. Piše da li je jedan račun uključen, a dugme „Podesi” vodi na postavku.", en: "At the top of the page “Invoices” are the companies with several shops. It says whether one invoice is on, and “Set up” opens the setting." },
      { area: "admin", bs: "Stranica firme pokazuje trošak po objektu i po usluzi za mjesec koji traje, i prije nego uključite jedan račun.", en: "The page of a company shows the cost by shop and by service for the current month, also before you switch on one invoice." },
      { area: "admin", bs: "Na stranici firme može se promijeniti naziv firme i ime vlasnika. Korisničko ime i poslani računi ostaju isti.", en: "On the page of a company you can change the name of the company and of the owner. The username and sent invoices stay the same." },
      { area: "business", bs: "Zajednički račun na vrhu ima pregled troška po objektu i po usluzi.", en: "The shared invoice has an overview of the cost by shop and by service at the top." },
      { area: "business", bs: "Na novim računima uz paket piše koje usluge sadrži.", en: "New invoices say which services a package includes." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Jedan račun za više objekata", "One invoice for several shops"],
    items: [
      { area: "admin", bs: "Na stranici firme može se uključiti jedan mjesečni račun za sve njene objekte. Na početku je isključeno.", en: "On the page of a company you can switch on one monthly invoice for all its shops. It is off at the start." },
      { area: "admin", bs: "Zajednički račun pokazuje stavke i zbir svakog objekta i ukupan iznos. Popust može biti za jedan objekat ili za cijelu firmu.", en: "The shared invoice shows the lines and total of each shop and the total amount. A discount can be for one shop or for the whole company." },
      { area: "admin", bs: "Nijedan objekat ne može biti naplaćen dva puta za isti mjesec. Računi koji su već poslani ostaju isti.", en: "No shop can be billed twice for the same month. Invoices that were already sent stay the same." },
      { area: "business", bs: "Vlasnik nalazi zajednički račun na stranici „Moji objekti”, a i kod svakog objekta, gdje piše koliko se odnosi na taj objekat.", en: "The owner finds the shared invoice on “My shops”, and also at each shop, with the part that is for this shop." },
    ],
  },
  {
    date: "2026-12-25",
    title: ["Narudžbe koje nisu uspjele i zone dostave", "Orders that failed and delivery zones"],
    items: [
      { area: "business", bs: "Kad objekat prihvati narudžbu, dugme „Odbij” više ne postoji. Dugme „Nije uspjelo” zatvara narudžbu s tačnim ishodom i razlogom.", en: "After a shop accepts an order, the button “Decline” is gone. The button “Did not succeed” closes the order with the exact outcome and reason." },
      { area: "business", bs: "Razlikuje se da li objekat nije mogao završiti narudžbu ili je kupac nije preuzeo ili platio. Samo ovo drugo se bilježi kupcu.", en: "It makes a difference whether the shop could not finish the order or the customer did not take or pay it. Only the second one is noted for the customer." },
      { area: "business", bs: "Neuspjela narudžba ne ulazi u prodaju. To sada vrijedi i za ranije narudžbe za stolom s oznakom „Nije završeno”, pa stariji izvještaji mogu biti malo manji.", en: "A failed order is no sale. This now also holds for earlier table orders marked “not completed”, so older reports can be a little lower." },
      { area: "business", bs: "Svaka zona dostave ima prekidač. Cijena i granica ostaju sačuvane i kad je zona isključena.", en: "Each delivery zone has a switch. The price and boundary stay saved while the zone is off." },
      { area: "business", bs: "Kod svake zone piše da li je cijena upisana, da li je nacrtana na mapi i da li kupci mogu naručiti.", en: "Each zone says whether the price is saved, whether it is drawn on the map and whether customers can order." },
      { area: "web", bs: "Kupac vidi šta se desilo s narudžbom: nije ispunjena, nije dostavljena ili nije plaćena, i zašto. Vidi i kad dostava zasad nije uspjela.", en: "The customer sees what happened to an order: not fulfilled, not delivered or not paid, and why. They also see when a delivery has not succeeded so far." },
      { area: "web", bs: "Dostava se nudi samo u zonama koje su uključene i nacrtane na mapi.", en: "Delivery is offered only in zones that are switched on and drawn on the map." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Prijave kupaca i prijave Klopi", "Complaints of customers and reports to Klopa"],
    items: [
      { area: "web", bs: "Problem s narudžbom sada ide objektu, a ne Klopi. Prije slanja piše ko dobija prijavu, a poslije se vide status i odgovor.", en: "A problem with an order now goes to the shop, not to Klopa. Before sending you see who gets the report, and later its status and answer." },
      { area: "web", bs: "Prijavu da objekat traži narudžbu mimo Klope i dalje dobija samo Klopa. Objekat je ne vidi.", en: "A report that a shop wants orders outside Klopa still goes only to Klopa. The shop does not see it." },
      { area: "web", bs: "Nova stranica „Pomoć i prijave”: prijavite problem s Klopom i pratite sve svoje prijave. Link je na dnu stranice i u profilu.", en: "New page “Help and reports”: report a problem with Klopa and follow all your reports. The link is at the bottom of the page and in the profile." },
      { area: "business", bs: "Nova stranica „Prijave kupaca”: nove, u obradi i riješene prijave, veza s narudžbom, odgovor i historija. Odgovaraju vlasnik i menadžer.", en: "New page “Customer complaints”: new, in progress and solved, with a link to the order, the answer and the history. The owner and manager answer." },
      { area: "business", bs: "Nova stranica „Pomoć Klope”: objekat šalje problem Klopi i vidi status i odgovor. Prijavu o računu Klope vidi samo vlasnik.", en: "New page “Help from Klopa”: the shop sends a problem to Klopa and sees the status and the answer. Only the owner sees a report about the invoice." },
      { area: "admin", bs: "Nova stranica „Prijave Klopi” za probleme objekata i kupaca s platformom: ko je poslao, ko je preuzeo, odgovori, ishod i sve radnje.", en: "New page “Reports to Klopa” for problems of shops and customers with the platform: who sent it, who has it, the answers, the outcome and all steps." },
      { area: "admin", bs: "„Prijave problema” su sada „Prijave objektima”: koliko se kupci žale na svaki objekat, na šta i kako se to mijenja. Admin tu više ne odgovara.", en: "“Complaints” are now “Complaints to shops”: how often customers complain about each shop, about what and how it changes. Admin no longer answers there." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Izvještaj mreže i upotreba kodova", "Network report and use of codes"],
    items: [
      { area: "admin", bs: "Nova stranica „Izvještaj mreže” sabira sve objekte: vrijednost završenih narudžbi, broj po vrsti, prodata jela i potvrđenu naplatu.", en: "The new page “Network report” adds up all shops: the value of completed orders, the number by type, dishes sold and confirmed payments." },
      { area: "admin", bs: "Birate period, prikaz po objektu ili po firmi, i samo jednu firmu ili objekat. Redovi tabele uvijek daju ukupan zbir.", en: "You choose the period, the view by shop or by company, and only one company or shop. The rows of the table always give the total." },
      { area: "admin", bs: "Odbijene, otkazane i nepreuzete narudžbe su odvojene i ne povećavaju prodaju.", en: "Declined, cancelled and no-show orders are kept apart and do not raise the sales." },
      { area: "business", bs: "Na stranici „Akcije i kodovi” novi prikaz „Upotreba kodova” pokazuje koliko se svaki kod uspješno koristio u periodu i koliko je popusta dao.", en: "On the page “Offers and codes”, the new view “Use of codes” shows how often each code was used successfully in a period and how much discount it gave." },
      { area: "business", bs: "Ispod su narudžbe s kodom: broj, datum, popust i status. Ime i telefon kupca su skraćeni.", en: "Below are the orders with a code: number, date, discount and status. The name and phone number of the customer are shortened." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Više objekata zajedno", "Several shops together"],
    items: [
      { area: "business", bs: "Stranica „Moji objekti” sada sabira brojeve svih vaših objekata. Izaberite sve, jedan ili bilo koju kombinaciju.", en: "The page “My shops” now adds up the numbers of all your shops. Choose all, one or any combination." },
      { area: "business", bs: "Vidite vrijednost završenih narudžbi, broj narudžbi po vrsti, dostave i potvrđenu naplatu, za danas i za izabrani period, ukupno i po objektu.", en: "You see the value of completed orders, the number of orders by type, deliveries and confirmed payments, for today and for the chosen period, in total and by shop." },
      { area: "business", bs: "Računaju se samo narudžbe unesene u Klopu. Za ranije dane objekat treba uslugu „Izvještaji”, kao i do sada.", en: "Only orders entered in Klopa count. For earlier days a shop needs the service “Reports”, as before." },
      { area: "admin", bs: "Na stranici „Objekti” novi prikaz „Po firmi” pokazuje svaku firmu s vlasnicima i svim njenim objektima. Može se pretraživati.", en: "On the page “Shops”, the new view “By company” shows every company with its owners and all of its shops. It can be searched." },
      { area: "admin", bs: "Svaka firma ima svoju stranicu, a sa stranice objekta jedan klik vodi na njegovu firmu.", en: "Every company has its own page, and one click on the page of a shop leads to its company." },
      { area: "admin", bs: "Dvije firme istog naziva se ne spajaju, nego dobiju upozorenje. Druge firme istog vlasnika su prikazane odvojeno.", en: "Two companies with the same name are not joined, but get a warning. Other companies of the same owner are shown separately." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Kontakti s objektom", "Contacts with a shop"],
    items: [
      { area: "admin", bs: "Na stranici objekta kartica „Bilješke i historija” sada se zove „Kontakti i historija”. Tu upisujete ko se javio, kako, kada i šta je tražio.", en: "On the page of a shop, the tab “Notes and history” is now called “Contacts and history”. There you write down who contacted Klopa, how, when and what they asked." },
      { area: "admin", bs: "Osobu birate među vlasnicima, menadžerima i radnicima tog objekta. Ako nema nalog, upišete ime, a ono ostaje označeno kao nepotvrđeno.", en: "You choose the person among the owners, managers and workers of that shop. If they have no account, you type the name, and it stays marked as not confirmed." },
      { area: "admin", bs: "Svaki Admin može preuzeti slučaj, dodati sljedeći korak ili dopunu, riješiti ga i ponovo otvoriti. Uz svaku radnju piše ko ju je uradio i kada.", en: "Every Admin can take over a case, add a next step or an addition, solve it and open it again. Every step shows who did it and when." },
      { area: "admin", bs: "Kontakt se ne briše. Greška se označi kao „Pogrešan unos” i ostaje vidljiva. Obične bilješke se i dalje mogu obrisati.", en: "A contact is not deleted. A mistake is marked as “Wrong entry” and stays visible. Plain notes can still be deleted." },
      { area: "admin", bs: "Otvoreni kontakti pišu na vrhu stranice objekta i na listi „Čeka na vas” na početnoj stranici.", en: "Open contacts are shown at the top of the page of the shop and in the list “Waiting for you” on the first page." },
      { area: "admin", bs: "Raniji pozivi, e-mailovi i posjete sada su među kontaktima. Za ono što tada nije sačuvano piše „Nije zabilježeno”.", en: "Earlier calls, emails and visits are now among the contacts. Whatever was not saved then says “Not recorded”." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Svi zahtjevi na jednom mjestu", "All requests in one place"],
    items: [
      { area: "admin", bs: "Stranica „Zahtjevi” sada pokazuje nove objekte i sve što postojeći objekti traže: usluge, pretplatu i marketing. Prvo su oni koji čekaju odgovor, a ispod su riješeni.", en: "The page “Requests” now shows new shops and everything existing shops ask for: services, subscription and marketing. Those waiting for an answer come first, the answered ones are below." },
      { area: "admin", bs: "Možete izabrati nove ili postojeće objekte, vrstu i status, i tražiti po objektu, firmi, osobi ili telefonu.", en: "You can choose new or existing shops, the type and the status, and search by shop, company, person or phone." },
      { area: "admin", bs: "Nove objekte prihvatate i odbijate na istoj stranici. Kod ostalih „Otvori i odgovori” vodi na stranicu na kojoj se i do sada odlučivalo.", en: "You accept and decline new shops on the same page. For the others, “Open and answer” leads to the page where the decision was made until now." },
      { area: "admin", bs: "Broj pored „Zahtjevi” u meniju sada broji sve što čeka odgovor, a ne samo nove objekte.", en: "The number beside “Requests” in the menu now counts everything that waits for an answer, not only new shops." },
      { area: "admin", bs: "Kod marketinga se od sada pamti ko je tražio, šta je tačno traženo, šta je odobreno i ko je odlučio.", en: "For marketing, Klopa now remembers who asked, what exactly was requested, what was approved and who decided." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Historija zahtjeva objekata", "History of shop requests"],
    items: [
      { area: "admin", bs: "U „Uslugama objekta” za svaki zahtjev piše ko je tražio i u kojoj ulozi, šta je bilo, šta je traženo, ko je odlučio i šta je na kraju objavljeno. Zahtjevi se više ne brišu, a zamijenjeni ostaju s oznakom „Zamijenjen”.", en: "“Shop services” shows for every request who asked and in which role, what was there before, what was requested, who decided and what was published in the end. Requests are no longer deleted, and replaced ones stay with the mark “Replaced”." },
      { area: "admin", bs: "Kad odbijate zahtjev za usluge, pretplatu, reklamu ili novi objekat, morate upisati razlog.", en: "When you decline a request for services, a subscription, a paid place or a new shop, you have to write a reason." },
      { area: "admin", bs: "Riješeni zahtjevi za pretplatu ostaju na stranici „Paket i računi”.", en: "Answered subscription requests stay on the page “Plan and invoices”." },
      { area: "admin", bs: "„Obriši podatke” kod prijave novog objekta briše nazive, ime, telefon, adresu, opis i razlog, a ostaju datum, grad i odluka. Ranije se brisalo sve.", en: "“Delete data” on an application of a new shop deletes the names, phone number, address, description and reason, and the date, town and decision stay. Before, everything was deleted." },
      { area: "admin", bs: "Kod starih zapisa piše „Nije zabilježeno” za sve što tada nije sačuvano.", en: "Old records say “Not recorded” for everything that was not saved then." },
      { area: "business", bs: "Vlasnik i menadžer dobijaju obavještenje kad Klopa odgovori na zahtjev za usluge, s razlogom ako je odbijen. Historija je na stranici „Usluge i QR kodovi”.", en: "The owner and manager get a notification when Klopa answers a request for services, with the reason if it was declined. The history is on the page “Services and QR codes”." },
      { area: "business", bs: "Vlasnik na stranici „Paket i računi” vidi ranije zahtjeve za pretplatu i odgovore.", en: "On the page “Plan and invoices” the owner sees earlier subscription requests and their answers." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Izmjene sa sastanka, prvi korak", "Changes from the meeting, first step"],
    items: [
      { area: "admin", bs: "Popravljeno u Kupcima i drugim listama: izabrani filter se više ne vraća sam na „Svi” ako u isto vrijeme kucate u pretragu, a upisana pretraga se ne gubi.", en: "Fixed in Customers and other lists: the chosen filter no longer jumps back to “All” when you type a search at the same time, and the typed search is not lost." },
      { area: "admin", bs: "Popravljeno: kupca nađete i kad broj upišete kao +387 61… ili 00387 61…", en: "Fixed: you also find a customer when you type the number as +387 61… or 00387 61…" },
      { area: "admin", bs: "Na stranici objekta sada piše „Uredi objekat” umjesto „Uredi umjesto objekta”.", en: "The page of a shop now says “Edit shop” instead of “Edit for the shop”." },
      { area: "business", bs: "„Kasa” se sada zove „Stanje”. Obračun je isti, a stranica jasnije kaže da pokazuje samo novac evidentiran kroz Klopu.", en: "“Cash” is now called “Balance”. The calculation is the same, and the page says more clearly that it shows only money recorded through Klopa." },
      { area: "business", bs: "Popravljeno: kartice vjernosti nađete i po broju upisanom s +387, a u izvještajima se izabrani period i vrsta narudžbe više ne poništavaju.", en: "Fixed: you also find loyalty cards by a number typed with +387, and in the reports the chosen period and order type no longer undo each other." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Prijedlozi izmjena", "Change suggestions"],
    items: [
      { area: "web", bs: "Na svakoj stranici je žuta sijalica. Kliknite je, izaberite element, dio stranice ili cijelu stranicu i napišite šta treba promijeniti.", en: "Every page has a yellow light bulb. Click it, choose an element, a section or the whole page, and write what should change." },
      { area: "business", bs: "Ista sijalica je i na stranicama objekta. Radi i na telefonu i u otvorenim prozorima, a može se pomjeriti u stranu.", en: "The same light bulb is on the pages of a shop. It also works on a phone and in open windows, and it can be dragged aside." },
      { area: "admin", bs: "Nova stranica „Prijedlozi” u meniju: svi prijedlozi s mjestom, prioritetom, statusom, komentarima i historijom.", en: "New page “Change Suggestions” in the menu: all suggestions with their place, priority, status, comments and history." },
      { area: "admin", bs: "„Kopiraj za plan” kopira označene prijedloge kao uredan tekst, a „Otvori i pokaži element” vodi pravo na mjesto.", en: "“Copy for plan” copies the chosen suggestions as tidy text, and “Open and show the element” leads straight to the place." },
      { area: "admin", bs: "Na dnu iste stranice sijalica se može isključiti za sve.", en: "At the bottom of the same page the light bulb can be switched off for everybody." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Sigurniji obrasci", "Safer forms"],
    items: [
      { area: "web", bs: "Popravljeno: ako pritisnete dugme prije nego što se stranica učita, lozinka i drugi podaci više ne mogu završiti u web adresi.", en: "Fixed: if you press a button before the page has loaded, the password and other details can no longer end up in the web address." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Novi izgled, peti dio: Admin", "New look, fifth part: Admin"],
    items: [
      { area: "admin", bs: "Tabele su mirnije: „Blokiraj” i „Pošalji” u redovima više nisu crvena polja. Crveno ostaje za glavno dugme na stranici.", en: "Tables are calmer: “Block” and “Send” in the rows are no longer red boxes. Red stays for the main button of a page." },
      { area: "admin", bs: "Pregled platforme i pregled objekta: iznosi u KM su veći, a ostali brojevi manji.", en: "Overview of the platform and of a shop: the amounts in KM are larger and the other numbers smaller." },
      { area: "admin", bs: "Objekti i narudžbe: pretraga ima svoj red, a filteri su ispod nje. Ime objekta stane u jedan red.", en: "Shops and orders: the search has its own line with the filters below it. The name of a shop fits in one line." },
      { area: "admin", bs: "Obrasci: polja su široka koliko treba. Cijene pojedinačnih usluga su u dvije kolone.", en: "Forms: fields are as wide as they need to be. The prices of single services are in two columns." },
      { area: "admin", bs: "Na telefonu se dugi nazivi kartica pomjeraju u stranu i ne lome se u tri reda.", en: "On a phone, tabs with long names slide sideways and do not break into three lines." },
    ],
  },
  {
    date: "2026-12-24",
    title: ["Novi izgled, četvrti dio: stranice objekta", "New look, fourth part: pages of a shop"],
    items: [
      { area: "business", bs: "Narudžbe uživo: kartice su kraće i preglednije. Broj i preostalo vrijeme su u prvom redu, a sljedeći korak je veliko dugme.", en: "Live orders: the cards are shorter and easier to scan. The number and the time left are in the first line, and the next step is a large button." },
      { area: "business", bs: "Kuhinja i vozač: veći broj narudžbe i veća dugmad. U kuhinji su i jela napisana većim slovima.", en: "Kitchen and driver: a larger order number and larger buttons. In the kitchen the dishes are written larger too." },
      { area: "business", bs: "Meni: dugmad uz jela su mirnija, pa se prvo vide jela i cijene. Na telefonu sve stane u dva reda.", en: "Menu: the buttons beside the dishes are quieter, so you see dishes and prices first. On a phone everything fits in two lines." },
      { area: "business", bs: "Dnevna ponuda: dan bez jela je samo jedan red.", en: "Daily offer: a day without dishes is only one line." },
      { area: "business", bs: "Postavke i paketi: dugmad na karticama su tamna. Crveno ostaje za glavno dugme na stranici.", en: "Settings and packages: the buttons on the cards are dark. Red stays for the main button of a page." },
      { area: "business", bs: "Popravljeno: u izvještajima mali grafikon više ne prekriva poređenje „od prije”.", en: "Fixed: in the reports the small chart no longer covers the comparison with the time before." },
    ],
  },
  {
    date: "2026-12-23",
    title: ["Novi izgled, treći dio: rezervacije", "New look, third part: reservations"],
    items: [
      { area: "business", bs: "U listi rezervacija vrijeme, gost, sto, status i dugmad stoje uvijek na istom mjestu. Na telefonu su dugmad preko cijele širine.", en: "In the list of reservations the time, guest, table, status and buttons are always in the same place. On a phone the buttons use the full width." },
      { area: "business", bs: "„Pravila rezervacija” i „Blokirani brojevi” se otvaraju klikom na cijeli red.", en: "“Reservation rules” and “Blocked numbers” open with a click anywhere on the row." },
      { area: "business", bs: "Tlocrt i kalendar su mirniji: ivice polja se bolje vide, a crveno je samo glavno dugme na vrhu. Boje stolova su ostale iste: zeleno, žuto, crveno.", en: "The floor plan and the calendar are calmer: the edges of fields are easier to see, and only the main button at the top is red. The colours of the tables are the same: green, yellow, red." },
      { area: "business", bs: "Zone dostave imaju mirnije boje, na karti i u tabeli. Tako ih vide i kupci.", en: "Delivery zones have calmer colours, on the map and in the table. Customers see the same ones." },
      { area: "business", bs: "Popravljeno: u kalendaru se prozor rezervacije gosta koji već sjedi ponovo zatvara dugmadima „Zatvori” i ×.", en: "Fixed: in the calendar, the window of a guest who is already seated closes again with “Close” and ×." },
    ],
  },
  {
    date: "2026-12-23",
    title: ["Novi izgled, drugi dio: naručivanje", "New look, second part: ordering"],
    items: [
      { area: "web", bs: "Stranica objekta ima istu širinu od vrha do dna, pa na računaru stanu tri jela u red. Meni počinje ranije.", en: "The page of a shop has one width from top to bottom, so three dishes fit in a row on a computer. The menu starts sooner." },
      { area: "web", bs: "Na telefonu su prečice (Rezervacije, Meni, Radno vrijeme) jedan red koji se pomjera, umjesto tri reda.", en: "On a phone the shortcuts (Reservations, Menu, Opening hours) are one sliding row instead of three rows." },
      { area: "web", bs: "U prozoru jela cijena je veća, izabrana veličina i dodaci su obojeni, a na red je lakše kliknuti.", en: "In the window of a dish the price is larger, the chosen size and extras are coloured, and a row is easier to tap." },
      { area: "web", bs: "Korpa i praćenje narudžbe: jasniji račun, veći ukupan iznos i veće vrijeme.", en: "Cart and order tracking: a clearer receipt, a larger total and a larger time." },
      { area: "web", bs: "Kad gost skenira kod na stolu, slika objekta je na telefonu niža, a dugme za rezervaciju nije više crveno. Funkcije su iste kao prije.", en: "When a guest scans the code on a table, the picture of the shop is lower on a phone and the reservation button is no longer red. The functions are the same as before." },
    ],
  },
  {
    date: "2026-12-23",
    title: ["Novi izgled, prvi dio", "New look, first part"],
    items: [
      { area: "web", bs: "Početna stranica je preglednija: veći naslov i pretraga, mirnije kategorije i kartice objekata. Na tabletu crtež više ne prekriva dugme „Pronađi klopu”.", en: "The home page is clearer: a larger title and search, calmer categories and shop cards. On a tablet the drawing no longer covers the button “Find food”." },
      { area: "web", bs: "Strelice pored reda se vide samo kad ima još kartica.", en: "The arrows beside a row are shown only when there are more cards." },
      { area: "business", bs: "Na pregledu objekta naslov je prvi, brojevi su veći, a podaci o meniju su u svom redu. Samo glavno dugme je crveno.", en: "On the overview of a shop the title comes first, the numbers are larger, and the figures about the menu have their own row. Only the main button is red." },
      { area: "business", bs: "Na telefonu zaglavlje zauzima dva reda umjesto tri, a na tabletu jedan.", en: "On a phone the head takes two rows instead of three, and on a tablet one." },
      { area: "admin", bs: "Dugmad, polja, kartice, tabele i prozori izgledaju isto u sva tri portala. Ivice polja se bolje vide. Funkcije su iste kao prije.", en: "Buttons, fields, cards, tables and windows look the same in all three portals. The edges of fields are easier to see. The functions are the same as before." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Marketing i početna stranica", "Marketing and the home page"],
    items: [
      { area: "web", bs: "Na vrhu početne stranice su baneri, a ispod klizni redovi: izdvojeni brendovi, istaknuti objekti, besplatna dostava i akcije. Plaćena mjesta imaju oznaku „Promovisano”.", en: "Banners are at the top of the home page, and below them sliding rows: featured brands, featured shops, free delivery and deals. Paid places are marked “Promoted”." },
      { area: "web", bs: "Istaknuti objekti su prvi u listi, sa zvjezdicom. Svaki grad ima svoje banere i svoj redoslijed redova.", en: "Featured shops come first in the list, with a star. Every town has its own banners and its own order of the rows." },
      { area: "web", bs: "Kad omiljeni objekat uvede besplatnu dostavu ili veći popust, kupac to vidi pod zvoncem, u „Ponude”. Samo ako je uključio ponude u profilu.", en: "When a favourite shop starts free delivery or a bigger discount, the customer sees it under the bell, in “Offers”. Only if offers are switched on in the profile." },
      { area: "business", bs: "Nova stranica „Reklama na Klopi”. Vlasnik bira mjesto, trajanje, početak i poziciju, a za baner i tekst, sliku i boju. Klopa odobrava, i tek tada ide na račun.", en: "New page “Promote on Klopa”. The owner chooses the place, length, start and position, and for a banner also the text, picture and colour. Klopa approves, and only then it goes on the invoice." },
      { area: "business", bs: "Za svako mjesto se vidi koliko ljudi ga je vidjelo i otvorilo, koliko je naručilo i koliki je promet. Isto je u izvještajima. Menadžer ne vidi cijene.", en: "For each place you see how many people saw and opened it, how many ordered and the sales. The reports show it too. A manager does not see prices." },
      { area: "business", bs: "Telefon, link, društvene mreže i reklama u nazivu više se ne mogu sačuvati u tekstovima objekta. Klopa vidi svaki pokušaj.", en: "A phone number, a link, social networks and advertising in a name can no longer be saved in the texts of a shop. Klopa sees every attempt." },
      { area: "business", bs: "Probni objekti su dobili nekoliko mjesta na poklon, na 60 dana.", en: "The test shops got a few places as a gift, for 60 days." },
      { area: "admin", bs: "Nova stranica „Marketing” sa sedam kartica: pregled s prihodom i rezultatima, zahtjevi, pozicije po gradu, kampanje s planom za šest sedmica, poruke, zaštita i postavke. „Poruke kupcima” su sada tu.", en: "New page “Marketing” with seven tabs: overview with income and results, requests, positions by town, campaigns with a six week plan, messages, protection and settings. “Messages” are now here." },
      { area: "admin", bs: "Zahtjev se može odobriti, promijeniti ili odbiti s razlogom. Kampanja se može pauzirati, produžiti, pomjeriti na drugu poziciju, zaustaviti ili pokloniti.", en: "A request can be approved, changed or declined with a reason. A campaign can be paused, extended, moved to another position, stopped or given as a gift." },
      { area: "admin", bs: "Klopini baneri, cijene i broj mjesta, zabranjene riječi i javljanja omiljenima se uređuju u marketingu. Objektu koji krši pravila marketing se može zaustaviti.", en: "Klopa's own banners, prices and number of places, blocked words and news for favourites are edited in marketing. Marketing of a shop that breaks the rules can be stopped." },
      { area: "admin", bs: "Pregled pokazuje i prihod od reklama i poruka, te zahtjeve i pokušaje koji čekaju.", en: "The overview also shows the income from promotion and messages, and the requests and attempts that wait." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Poruke kupcima", "Messages to customers"],
    items: [
      { area: "business", bs: "Nova stranica „Poruke kupcima”. Vlasnik i menadžer šalju poruku svim kupcima, stalnim kupcima ili onima koji dugo nisu naručili. Prije slanja se vidi koliko ljudi je dobija i kako izgleda.", en: "New page “Messages”. The owner and the manager send a message to all customers, to regulars or to those not seen lately. Before sending you see how many people get it and what it looks like." },
      { area: "business", bs: "Vlasnik kupuje poruke odmah, bez čekanja. Što ih više kupi odjednom, to je jedna jeftinija. Iznos ide na mjesečni račun, i u besplatnim mjesecima.", en: "The owner buys messages at once, without waiting. The more they buy at once, the less one costs. The amount goes on the monthly invoice, also in the free months." },
      { area: "business", bs: "Za svaku poslanu poruku se vidi koliko ju je ljudi dobilo i otvorilo, koliko ih je naručilo u 3 dana i koliki je bio promet. Isto je i u izvještajima. Imena se ne prikazuju.", en: "For each sent message you see how many people got and opened it, how many ordered within 3 days and the sales. The reports show it too. Names are not shown." },
      { area: "business", bs: "Tri probna objekta su dobila nekoliko poruka na poklon.", en: "Three test shops got a few messages as a gift." },
      { area: "web", bs: "Poruke objekata stižu pod zvonce, u „Ponude”, samo kupcima koji su uključili ponude u profilu.", en: "Messages of shops arrive under the bell, in “Offers”, only for customers who switched offers on in the profile." },
      { area: "web", bs: "Ispod poruke se jednim dodirom isključuju poruke tog objekta, i isto tako ponovo uključuju.", en: "Below a message one tap turns off the messages of that shop, and another turns them on again." },
      { area: "admin", bs: "Nova stranica „Poruke kupcima”: sve poslane poruke s pretragom i sakrivanjem, prodaja po objektima, poklanjanje poruka i cjenovnik.", en: "New page “Messages”: all sent messages with a search and hiding, sales for each shop, giving messages and the price list." },
      { area: "admin", bs: "Kupljene poruke su posebna stavka na računu objekta. Funkcija se može isključiti na kartici „Funkcije”.", en: "Bought messages are a line of their own on the invoice of the shop. The function can be switched off on the tab “Functions”." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Izvještaji", "Reports"],
    items: [
      { area: "business", bs: "Nova stranica „Izvještaji” za vlasnika i menadžera: promet, broj narudžbi, prosjek i izgubljene narudžbe za jučer, 7, 14 ili 30 dana, s poređenjem s periodom prije. Mora biti u pretplati.", en: "New page “Reports” for the owner and manager: sales, number of orders, average and lost orders for yesterday, 7, 14 or 30 days, compared with the period before. It must be in the subscription." },
      { area: "business", bs: "Vidi se odakle dolazi promet, u koje sate i dane stižu narudžbe, šta se najbolje i najslabije prodaje, i koliko se gosti s profilom vraćaju.", en: "You see where sales come from, on which hours and days orders arrive, what sells best and worst, and how often guests with a profile return." },
      { area: "business", bs: "Izvještaj mjeri i brzinu kuhinje, dostavu na vrijeme po zonama, promet po stolovima, šta su donijeli promo kodovi i zašto su narudžbe izgubljene.", en: "The report also measures the speed of the kitchen, deliveries on time for each zone, sales for each table, what promo codes brought and why orders were lost." },
      { area: "business", bs: "Tabela po danima se može preuzeti za Excel. Samo vlasnik vidi koliko u tom periodu košta Klopa.", en: "The table by day can be downloaded for Excel. Only the owner sees what Klopa costs in that period." },
      { area: "business", bs: "Broje se otvaranja menija, i posebno ona s QR koda na stolu. Današnji broj je na stranici „Pregled”.", en: "Openings of the menu are counted, and separately those from the QR code on a table. Today's number is on the page “Overview”." },
      { area: "business", bs: "Tri probna objekta su dobila izmišljene narudžbe za zadnja dva mjeseca, da izvještaji imaju šta pokazati.", en: "Three test shops got invented orders of the last two months, so the reports have something to show." },
      { area: "admin", bs: "„Izvještaji” se sada mogu dodati u pretplatu objekta i isključiti na kartici „Funkcije”. U korištenju usluga se vide i otvaranja menija.", en: "“Reports” can now be added to the subscription of a shop and switched off on the tab “Functions”. The use of services also shows openings of the menu." },
    ],
  },
  {
    date: "2026-12-22",
    title: ["Vjernost gostiju: pečati i nagrade", "Loyalty: stamps and rewards"],
    items: [
      { area: "web", bs: "Gost s profilom skuplja pečate. Kartica s brojem pečata je na stranici objekta i u profilu.", en: "A guest with a profile collects stamps. The card with the number of stamps is on the page of the shop and in the profile." },
      { area: "web", bs: "„Pokaži karticu” otvara QR kod, broj kartice i kod za konobara koji se mijenja svake minute.", en: "“Show card” opens a QR code, the card number and a code for the waiter that changes every minute." },
      { area: "web", bs: "Kad je kartica puna, nagrada se označi u korpi i odmah skine s računa. Ako se narudžba otkaže ili odbije, pečati se vrate.", en: "When the card is full, the reward is ticked in the cart and taken off the bill at once. If the order is cancelled or refused, the stamps come back." },
      { area: "business", bs: "Nova stranica „Vjernost gostiju”. Vlasnik bira koliko pečata treba, gdje se dobijaju i šta je nagrada: iznos, postotak ili jelo. Mora biti u pretplati.", en: "New page “Loyalty”. The owner chooses how many stamps are needed, where guests get them and what the reward is: an amount, a percentage or a dish. It must be in the subscription." },
      { area: "business", bs: "Pečat za online narudžbu se upiše sam kad je narudžba završena i novac označen kao primljen. U objektu ga upiše radnik, s brojem računa, najviše jedan dnevno po kartici.", en: "The stamp for an online order is added by itself when the order is completed and the money is marked as received. In the venue a worker adds it, with the bill number, at most one a day for each card." },
      { area: "business", bs: "Gost bez aplikacije može dobiti štampanu karticu. Kad kasnije otvori profil s istim telefonom, kartica pređe u profil.", en: "A guest without the app can get a printed card. When they later open a profile with the same phone number, the card moves there." },
      { area: "business", bs: "Vlasnik i menadžer vide dnevnik svih pečata i nagrada, mogu ga preuzeti za Excel i poništiti ručni pečat. Neobične promjene su posebno označene.", en: "The owner and manager see a log of all stamps and rewards, can download it for Excel and undo a stamp given by hand. Unusual changes are marked." },
      { area: "business", bs: "Promo kod sada može biti samo za goste s karticom vjernosti.", en: "A promo code can now be only for guests with a loyalty card." },
      { area: "admin", bs: "„Vjernost” se sada može dodati u pretplatu objekta i isključiti na kartici „Funkcije”.", en: "“Loyalty” can now be added to the subscription of a shop and switched off on the tab “Functions”." },
    ],
  },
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

/** Writes the newest five updates into "What is new" of README.md, each with a link to its place in the change log. */
export const withNews = (readme: string) => readme.replace(/(<!-- news:start.*? -->\n)[^]*?(<!-- news:end -->)/, (_, start: string, end: string) => `${start}
| Update | Date | What changed |
|---|---|---|
${CHANGES.slice(0, 5).map((c, i) => {
  const place = `${versionAt(i)}. ${c.title[1]} (${c.date})`.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-"); // as GitHub names a heading
  return `| ${versionAt(i)} | ${c.date} | [${c.title[1]}](docs/CHANGELOG.md#${place}) |\n`;
}).join("")}
All updates: [change log](docs/CHANGELOG.md).

${end}`);

/** The text of docs/CHANGELOG.md. */
export const changelogPage = () => `# Change log

Do not edit this page. It is written from \`src/i18n/changes.ts\` with \`npm run progress\`. The same list is in the Admin portal under "Promjene".
${CHANGES.map((c, i) => `
## ${CHANGES.length - i}. ${c.title[1]} (${c.date})

${c.items.map((x) => `- **${{ web: "Guests", business: "Business", admin: "Admin" }[x.area]}:** ${x.en}\n`).join("")}`).join("")}`;
