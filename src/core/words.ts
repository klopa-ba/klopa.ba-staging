import { plain } from "./menu";

/* A small word list for "Translate automatically": Bosnian | German | Turkish, copied from the prototype (js/data/translations.js).
   Names that stay the same are listed too. A real translation service could replace it later. */
const LIST = `
Pizze|Pizza|Pizzalar
Paste|Pasta|Makarnalar
Sa roštilja|Vom Grill|Izgaralar
Kuhana jela|Hausmannskost|Ev yemekleri
Supe i čorbe|Suppen|Çorbalar
Salate|Salate|Salatalar
Pite|Blätterteig-Pasteten|Börekler
Burgeri|Burger|Burgerler
Doneri i tortilje|Döner und Wraps|Döner ve dürüm
Prilozi|Beilagen|Garnitürler
Iz woka|Aus dem Wok|Wok yemekleri
Riba|Fisch|Balık
Doručak|Frühstück|Kahvaltı
Peciva|Gebäck|Hamur işleri
Hljeb i somuni|Brot|Ekmekler
Kolači i deserti|Kuchen und Desserts|Tatlılar
Kafa|Kaffee|Kahve
Topli napici|Heiße Getränke|Sıcak içecekler
Hladni napici|Kalte Getränke|Soğuk içecekler
Sladoled|Eis|Dondurma
Dnevna ponuda|Tagesangebot|Günün menüsü
Margarita|Margherita|Margarita
Capricciosa|Capricciosa|Capricciosa
Četiri sira|Vier Käse|Dört peynirli
Diavola|Diavola|Diavola
Bosanska|Bosnische Pizza|Boşnak usulü
Vegetarijana|Vegetarische Pizza|Vejetaryen
Tuna|Thunfischpizza|Ton balıklı
Calzone|Calzone|Calzone
Špagete carbonara|Spaghetti Carbonara|Spagetti carbonara
Tagliatelle bolognese|Tagliatelle Bolognese|Tagliatelle bolonez
Penne s pestom|Penne mit Pesto|Pesto soslu penne
Lazanje iz peći|Lasagne aus dem Ofen|Fırında lazanya
Njoke s četiri sira|Gnocchi mit vier Käsesorten|Dört peynirli gnocchi
Ćevapi u somunu|Ćevapi im Fladenbrot|Somun arası köfte
Pljeskavica|Pljeskavica (Hacksteak)|Pljeskavica (ızgara köfte)
Sudžukice|Sudžuk-Würstchen|Izgara sucuk
Pileći ražnjići|Hähnchenspieße|Tavuk şiş
Pileći file na žaru|Gegrilltes Hähnchenfilet|Izgara tavuk göğsü
Teletina ispod sača|Kalbfleisch unter der Glocke|Saç altında dana
Miješano meso|Gemischte Grillplatte|Karışık ızgara
Biftek|Beefsteak|Biftek
Punjena pljeskavica|Gefüllte Pljeskavica|Dolgulu pljeskavica
Begova čorba|Begova-Suppe (Huhn und Okra)|Bey çorbası
Teleća čorba|Kalbssuppe|Dana çorbası
Paradajz čorba|Tomatensuppe|Domates çorbası
Riblja čorba|Fischsuppe|Balık çorbası
Dolma i sarma|Gefülltes Gemüse und Krautwickel|Dolma ve sarma
Bosanski lonac|Bosnischer Eintopf|Boşnak güveci
Japrak|Gefüllte Weinblätter|Yaprak sarması
Grah sa suhim mesom|Bohneneintopf mit Rauchfleisch|Kuru etli fasulye
Klepe|Klepe (Teigtaschen)|Boşnak mantısı
Musaka od krompira|Kartoffel-Moussaka|Patates musakka
Šopska salata|Schopska-Salat|Şopska salatası
Sezonska salata|Salat der Saison|Mevsim salatası
Cezar salata|Caesar Salad|Sezar salata
Grčka salata|Griechischer Salat|Yunan salatası
Obrok salata s piletinom|Großer Salat mit Hähnchen|Tavuklu salata
Burek|Burek mit Fleisch|Kıymalı börek
Sirnica|Pastete mit Frischkäse|Peynirli börek
Zeljanica|Spinatpastete|Ispanaklı börek
Krompiruša|Kartoffelpastete|Patatesli börek
Tikvenjača|Kürbispastete|Kabaklı börek
Buredžici|Kleine Bureks mit Sauerrahm|Küçük börekler
Klasik burger|Klassischer Burger|Klasik burger
Cheeseburger|Cheeseburger|Cheeseburger
BBQ dimljeni|Rauchiger BBQ-Burger|Füme BBQ burger
Kajmak burger|Kajmak-Burger|Kaymaklı burger
Hrskava piletina|Knuspriges Hähnchen|Çıtır tavuk
Vege burger|Veggie-Burger|Sebze burger
Doner u lepinji|Döner im Fladenbrot|Ekmek arası döner
Durum|Dürüm|Dürüm
Pileća tortilja|Hähnchen-Wrap|Tavuklu dürüm
Falafel tortilja|Falafel-Wrap|Falafel dürüm
Quesadilla|Quesadilla|Quesadilla
Doner tanjir|Dönerteller|Döner tabağı
Pileći medaljoni|Hähnchen-Nuggets|Tavuk nugget
Pileća krilca|Chicken Wings|Tavuk kanatları
Pomfrit|Pommes frites|Patates kızartması
Krompir kriške|Kartoffelecken|Elma dilim patates
Kolutići luka|Zwiebelringe|Soğan halkası
Grilovano povrće|Grillgemüse|Izgara sebze
Domaći ajvar|Hausgemachter Ajvar|Ev yapımı ajvar
Kajmak|Kajmak|Kaymak
Somun|Fladenbrot|Somun ekmeği
Pad thai|Pad Thai|Pad thai
Rezanci s junetinom|Nudeln mit Rindfleisch|Dana etli noodle
Rezanci s povrćem|Nudeln mit Gemüse|Sebzeli noodle
Kung pao piletina|Kung-Pao-Hähnchen|Kung pao tavuk
Zeleni curry|Grünes Curry|Yeşil köri
Teriyaki piletina|Teriyaki-Hähnchen|Teriyaki tavuk
Pržena riža s jajima|Gebratener Reis mit Ei|Yumurtalı pilav
Rezanci sa škampima|Nudeln mit Garnelen|Karidesli noodle
Proljetne rolnice|Frühlingsrollen|Çin böreği
Tom yum|Tom Yum|Tom yum
Miso supa|Misosuppe|Miso çorbası
Pastrmka na žaru|Gegrillte Forelle|Izgara alabalık
Brancin|Wolfsbarsch|Levrek
Orada|Dorade|Çipura
Lignje na žaru|Gegrillter Tintenfisch|Izgara kalamar
File lososa|Lachsfilet|Somon fileto
Omlet sa sirom|Käseomelett|Peynirli omlet
Bosanski doručak|Bosnisches Frühstück|Boşnak kahvaltısı
Tost s avokadom|Avocado-Toast|Avokadolu tost
Granola s jogurtom|Granola mit Joghurt|Yoğurtlu granola
Tost sir i šunka|Toast mit Käse und Schinken|Peynirli ve jambonlu tost
Sendvič sa suhim mesom|Sandwich mit Rauchfleisch|Kuru etli sandviç
Kroasan|Croissant|Kruvasan
Kroasan s čokoladom|Schokocroissant|Çikolatalı kruvasan
Kifla sa sirom|Hörnchen mit Käse|Peynirli ay çöreği
Pogačice sa sirom|Käsebrötchen|Peynirli poğaça
Pizza komad|Pizzastück|Dilim pizza
Đevrek|Sesamring|Simit
Hrenovka u tijestu|Würstchen im Teig|Hamurda sosis
Štrudla s jabukom|Apfelstrudel|Elmalı ştrudel
Hljeb s kvasom|Sauerteigbrot|Ekşi mayalı ekmek
Raženi hljeb|Roggenbrot|Çavdar ekmeği
Lepinja|Fladenbrot (Lepinja)|Lepinya ekmeği
Kukuruzni hljeb|Maisbrot|Mısır ekmeği
Baklava|Baklava|Baklava
Tufahija|Gefüllter Apfel mit Walnüssen|Tufahi (cevizli elma tatlısı)
Hurmašice|Hurmašice (Sirupgebäck)|Hurma tatlısı
Cheesecake|Käsekuchen|Cheesecake
Tiramisu|Tiramisu|Tiramisu
Čokoladni lava kolač|Schokoküchlein mit flüssigem Kern|Sufle
Trileće|Trileçe|Trileçe
Krempita|Cremeschnitte|Kremalı milföy
Palačinke s Eurokremom|Pfannkuchen mit Nusscreme|Çikolata kremalı krep
Banana bread|Bananenbrot|Muzlu ekmek
Bosanska kafa|Bosnischer Kaffee|Boşnak kahvesi
Espresso|Espresso|Espresso
Makijato|Macchiato|Macchiato
Cappuccino|Cappuccino|Cappuccino
Caffe latte|Caffè Latte|Caffe latte
Ledeni latte|Eis-Latte|Buzlu latte
Čaj|Tee|Çay
Salep|Salep|Salep
Topla čokolada|Heiße Schokolade|Sıcak çikolata
Domaća limunada|Hausgemachte Limonade|Ev yapımı limonata
Cijeđena narandža|Frischer Orangensaft|Taze portakal suyu
Sok od zove|Holundersaft|Mürver suyu
Cola 0,33 l|Cola 0,33 l|Kola 0,33 l
Mineralna voda 0,5 l|Mineralwasser 0,5 l|Maden suyu 0,5 l
Izvorska voda 0,5 l|Stilles Wasser 0,5 l|Su 0,5 l
Jogurt 0,25 l|Trinkjoghurt 0,25 l|İçme yoğurdu 0,25 l
Ayran|Ayran|Ayran
Smoothie šumsko voće|Waldfrucht-Smoothie|Orman meyveli smoothie
Sladoled, dvije kugle|Eis, zwei Kugeln|Dondurma, iki top
Voćni kup|Früchtebecher|Meyveli kup
Grah, salata i somun|Bohneneintopf, Salat und Fladenbrot|Kuru fasulye, salata ve ekmek
Supa i pola porcije ćevapa|Suppe und halbe Portion Ćevapi|Çorba ve yarım porsiyon köfte
Pašta dana i limunada|Pasta des Tages und Limonade|Günün makarnası ve limonata
Riba dana s blitvom|Fisch des Tages mit Mangold|Günün balığı ve pazı
Veličina|Größe|Boy
Mala (25 cm)|Klein (25 cm)|Küçük (25 cm)
Srednja (32 cm)|Mittel (32 cm)|Orta (32 cm)
Porodična (45 cm)|Familie (45 cm)|Aile boyu (45 cm)
Dodaci|Extras|Ekstralar
Dodatni sir|Extra Käse|Ekstra peynir
Pureća šunka|Putenschinken|Hindi jambon
Šampinjoni|Champignons|Mantar
Masline|Oliven|Zeytin
Pavlaka|Sauerrahm|Ekşi krema
Porcija|Portion|Porsiyon
Mala|Klein|Küçük
Velika|Groß|Büyük
Uz to|Dazu|Yanında
Ajvar|Ajvar|Ajvar
Luk|Zwiebeln|Soğan
Dodatni somun|Extra Fladenbrot|Ekstra somun
Meso|Fleisch|Et
Jedna pljeskavica|Ein Patty|Tek köfte
Dvije pljeskavice|Zwei Patties|Çift köfte
Cheddar|Cheddar|Cheddar
Goveđa slanina|Rinderspeck|Dana bacon
Jalapeño|Jalapeño|Jalapeño
Jaje na oko|Spiegelei|Sahanda yumurta
Sosevi|Soßen|Soslar
Kečap|Ketchup|Ketçap
Majoneza|Mayonnaise|Mayonez
Ljuti sos|Scharfe Soße|Acı sos
Sos od bijelog luka|Knoblauchsoße|Sarımsaklı sos
Ljutina|Schärfe|Acılık
Blago|Mild|Az acılı
Srednje|Mittel|Orta
Ljuto|Scharf|Acılı
Mlijeko|Milch|Süt
Obično|Normal|Normal
Bez laktoze|Laktosefrei|Laktozsuz
Zobeno|Hafermilch|Yulaf sütü
Količina|Menge|Miktar
250 g|250 g|250 g
400 g|400 g|400 g
1 kg|1 kg|1 kg
Uz pitu|Zur Pastete|Böreğin yanında
Kisela pavlaka|Sauerrahm|Ekşi krema
Prilog|Beilage|Garnitür
Blitva s krompirom|Mangold mit Kartoffeln|Patatesli pazı
Salata|Salat|Salata
`;

export const WORDS: ReadonlyMap<string, { de: string; tr: string }> = new Map(LIST.trim().split("\n").map((line) => {
  const [bs, de, tr] = line.split("|");
  return [plain(bs), { de, tr }];
}));
