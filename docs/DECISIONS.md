# Decisions and their reasons

Newest group first. A decision stays here when it is replaced: write the new one and name the old one. "Owners" means the two people who own the project. "Technical" means decided during the work, and open for a better idea.

## Open

Nothing is open now.

## Owners

All from 21 December 2026.

| Decision | Reason |
|---|---|
| **Staging has a fresher look than the prototype** (23 December 2026, first tried on the branch `experiment/redesign`, then joined with `main`). Same layout, colours, logo and functions, with the font of the device. Changes the rule "staging copies the look of the prototype" | The owners compared both and chose the new one. All of it is in `src/ui/design`, so it is easy to change or remove |
| **Customers sign in with an email and a code, and the test site shows the code on the screen** | Same steps as in the prototype, and nothing to set up. Everybody who knows a test address can open it, so only invented data. Real emails before real customers |
| **Emails go only to one shared test inbox** (Resend, without our own domain). Sign-in codes are not sent yet and stay on the screen for everybody | The owners can try real emails for free, and nothing is ever sent to an invented or unknown address |
| **One email for each order**: the receipt when the shop accepts, or the reason when it refuses. And the answer to a reservation. Ready, on the way and failed are only in the app. After the page has answered, and a failed email is not repeated | People should not get too many emails, the free plan has 100 a day, and staff must never wait for one |
| **Customers can also sign in with Google**, for now only the owners and invited testers. Replaces "Google sign-in waits" | No new account to remember. Real emails and names come with it, so not everybody yet |
| **Klopa only sends the order of a table to the staff.** No open table bill, no "paid" button. Guests pay at the cash register of the shop | Simpler, and the shop needs its fiscal cash register anyway |
| Admin can set a new password for every owner and staff member, and there can be several Admins | Klopa must be able to help every shop. Before, only the owner could do it for the staff |
| Worker PINs for a shared tablet can wait | Table orders are more useful first |
| Staging copies the functions **and the look** of the prototype. A difference must have a reason in the list of progress | The first staging pages looked different, and the prototype had already been agreed |
| One list of progress for all functions, with function and look apart | Nothing of the prototype may be forgotten |
| Vercel's free plan, on the personal account of one owner. The GitHub project stays public | Staging must cost nothing. An organisation's private project needs a paid plan |
| Instagram and Facebook of a shop have their own fields. In descriptions and messages they are still not allowed | Guests find them beside the phone number, and texts stay free of advertising. Only the name of the page is saved, so the link cannot lead to another site |
| Only invented people, names and phone numbers | The site is public and there is no legal advice yet |
| Size of staging: 5 shops, 10 staff, 20 customers. Later 100 shops, 300 staff, 1000 customers | Small now, growing with migrations and without a rebuild |
| A call for a waiter or the bill is finished when somebody takes it (the prototype has a second tap "Done") | The owners asked for it: one tap is enough. Only food goes through the steps |
| Order of the services: menu, reservations, table orders, pickup, delivery | From simple to difficult, each useful alone |
| Reservations without an account, with name and phone number | Fewer steps for guests |
| A phone number is blocked per shop. Shops can report it, and Admin decides on a block for all shops | One shop's quarrel must not close all others |
| One owner can have several shops with one overview. Staff see only their own shops | Owners asked for it |
| A shop can use one shared account on a tablet, or several accounts | Both ways are used in real shops |
| The word `open` as shared password opens the guest site to everybody | Testers did not want one more password |
| No commission per order, no card payment, no SMS, no couriers | See [PRD.md](PRD.md) |
| We do not own `klopa.ba`, and the name may change | So the name is only in `src/config/brand.ts` |

## Technical

| Decision | Reason |
|---|---|
| An account that used Google no longer opens with the email code, while codes are shown on the screen. The first Google sign-in also signs out all other devices of that account | Otherwise anybody who knows the email could open the account of a real person |
| Of Google we keep only the name, the email and Google's number of the person. No picture and no key to the Google account | We need nothing more |
| Only the one address where Google returns is open from the sign-in library | Its other addresses could make accounts from outside |
| Translations are saved with the category or dish, in one column for all languages | A draft and "the previous menu" copy them too. A new language needs only a small change |
| Taking a language away keeps its translations | As in the prototype. Nothing has to be written twice |
| The link `?lang=de` saves the language and opens the page without it | The QR code opens the right language, and the guest can still change it |
| Sorting and filters show only what has real data | A filter "rating" without ratings would find nothing |
| Filters for preparation time count only shops that take orders | Otherwise the time means nothing to the guest |
| Admin's first page counts only what exists, and says that orders and income come later | Invented numbers would mislead |
| Notifications are read from the records, only "last seen" is saved | Nothing is stored twice, and nothing can be forgotten |
| Admin publishes services only after ticking that the owner agreed. If something changed meanwhile, it is refused | As in the prototype. Two people cannot overwrite each other |
| "Open as the shop" stays in the Admin portal and is written in the activity | No sign-in with somebody else's account, and the owner knows about it |
| Admin uses the same pages as the shop to edit its menu, daily offer and settings | One place to repair. Rights come from PostgreSQL |
| The key of a type or food group never changes, only its name | Shops, dishes and shared links use the key |
| One Next.js app for three portals, not three apps | One thing to start, test and publish |
| PostgreSQL. Supabase online, PGlite on our computers | No Docker to install. The same migrations and permission rules run in both |
| Kysely with plain SQL migrations, not the Supabase library | Not tied to Supabase, and the SQL is readable |
| Permissions in the server **and** in PostgreSQL (row-level security) | One mistake in the code does not open another shop's data |
| Better Auth in our own database. Its own web addresses stay closed | Free, and accounts move with us. Only our actions sign people in, with our limits |
| Staff have a username, and may add an email for a forgotten password. Several accounts may have the same one, also the one of a customer. The owner can still set a new password | Staff often share a device, and one person may have several accounts |
| Customers may choose a password, but nobody must. Whoever has one no longer signs in with the code on the screen | Decision of the owners. Testing stays easy, and an account can be protected |
| The newsletter is only from Klopa. Shops cannot send one | Their messages stay inside the app, which costs nothing, and too many emails would make people leave |
| The consent to the newsletter is separate from offers inside the app | People agreed to offers "only in the app". An email needs its own yes |
| A newsletter goes out in small steps while the page of Admin is open, at most 60 in 24 hours. The rest is continued by hand | The free plan has 100 emails a day, and receipts and codes must always have room. No extra service for waiting work is needed |
| No forgotten password for Admin | An Admin reaches every shop. Another Admin sets the password, or Vercel |
| Admin needs a second check (authenticator app) online | This account reaches every shop |
| A new shop applies without an account. Admin calls, makes the shop and tells the owner the sign-in details | No email service yet, and no spam accounts |
| Photos are in the database, made small on the phone | No extra service or key. Move them to file storage before about 500 photos (Supabase's free plan has 500 MB) |
| A menu draft is a copy of the rows, not a JSON text | The same forms and checks work for both. Photos and links stay after publishing |
| The 30-day rule of old prices is checked by PostgreSQL | It must also hold for a change that does not come from our form |
| Styles and drawings are copied from the prototype by a script | They can never drift apart by hand |
| Nothing special from Vercel (database, storage, timed jobs) | We can move the app later |
| Migrations run before each online build | Nobody needs the online database password at home. A failed one changes nothing |
| Replaced by the owners: worker PINs (B-LOYALTY-7) wait. Before: after phase 3, before phase 4 | Reservations work without them, and they are a separate piece of work |
| Open pages ask for news every few seconds, instead of a permanent connection | Works on every free plan and after every lost connection. The answer is small |
| Orders and calls of a table are in one table, `orders` | They share the steps, the times and the board, as in the prototype |
| What the clock closes is closed before every reading, not by a timed job | No extra service, and nobody ever sees an old state |
| One lock for each shop, not a rule in the table, stops two guests from getting one table | The rules also count all seats, blocked times and guests who stay longer. A test on real PostgreSQL proves it |
| A guest without an account is known by a secret link in a cookie | No password, and it can be opened on another device |
| A risky customer has 3 orders that were not picked up. Missed reservations are shown, but do not count. This replaces "3 missed reservations" | As in the prototype, now that there are orders |
| Customers have no rights in PostgreSQL | One place with all checks for orders, and nothing to forget in the policies |
| Favourites need a profile | They then work on every device. In the prototype they belong to the demo account too |
| Signing out empties the cart | The device may be shared |
| "Money received" is separate from the step of the order, and a paid order never goes back to preparation | The cash of a day must always fit the orders |
| The cash page counts only pickup and delivery | Guests at a table pay at the cash register of the shop |
| The map is Leaflet with pictures of OpenStreetMap | Free and without a key. Another provider is one changed line |
| A point on the map decides the zone, not the text of the address | Many streets here have no numbers, and searching addresses costs money |
| Distance and driving time are a straight line × 1.35 at 25 km/h | As in the prototype. Real routes need a paid service. The driver gets the real route in Google Maps |
| Staff may enter a delivery below the minimum, customers may not | As in the prototype. The shop decides on the phone |
| A driver account sees only deliveries, checked by PostgreSQL | Addresses of other people are private |
| The driver of an order is a name, not an account | The owner or a waiter often drives |
| With a saved address, the home page shows only that town | As in the prototype |
| The floor plan is the code of the prototype, copied by the script | It was already agreed and tried. Writing it again would bring new mistakes |
| "Send" an invoice shows it in the shop's portal, without an email | We have no email service yet. As in the prototype |
| A sent invoice is protected by PostgreSQL, also from Admin. Mistakes are corrected on the next one | Numbers and amounts must stay as the shop got them |
| One invoice for several shops is switched on by Admin for each company, and is off at the start | Nothing changes for others, and invoices that were sent stay as they are. An accountant still has to confirm it before the first real one |
| A shared invoice uses the same numbers as all others, and shows a total for each shop | One row of numbers without gaps. The owner sees what each shop costs |
| The shop goes on the invoice of the company it belongs to on the day of preparing | An invoice has one buyer. A month is not split between two companies. Admin prepares it before moving a shop, when the old company should pay |
| Admin corrects the name of a company and of its owner. The username stays, and another person as owner is not a change of name | The same account keeps its password and shops. A new person needs an own account |
| A new copy for a company is an overview without a number, not a changed invoice | Two versions of one invoice number would be a problem. The overview is always up to date and names the invoices that count |
| The free months begin with the approval, not with the registration | A shop does not lose days while it waits for us |
| An agreed price counts from the first of this month | One month has one price. Older months keep theirs |
| Menu, orders, tables and reservations change only together with the services of the shop | The price and what works can never be different |
| Functions of phase 8 are shown as "coming soon" and cannot be bought alone | The packages stay as in the prototype, and nobody pays for something that does not exist |
| Managers and staff do not see prices or invoices | It is between Klopa and the owner |
| One review for each completed order, only from the signed-in customer who ordered. Names are shown short ("Ana M.") | Only real guests rate, and their full names stay private |
| A shop replies once and cannot change or delete a review | Everybody can trust what they read |
| A complaint that a shop wants orders outside Klopa is seen only by Klopa | The shop could otherwise put pressure on the customer |
| The shop answers complaints about its orders. Klopa only sees how many there are, of which kind and how they end | The shop can solve them. Klopa follows the quality without names, orders and texts of customers |
| In a shop, the owner and manager read and answer complaints. Waiters, kitchen and drivers do not see them | A complaint can be about a worker. It is the same rule as for reviews |
| Reports to Klopa have their own place. Every Admin can take one over, and the sender sees the status and the answers, but not the notes and who at Klopa answered | Problems of the platform do not mix with problems of an order |
| Only the owner sends and sees a report about the invoice of Klopa | Managers do not see the prices of Klopa |
| Private messages of guests are read only by the owner, not by managers or Klopa | The page promises exactly this |
| Every guest sees both the Google link and the private message | Google does not allow sending only happy guests to a review |
| Reviews on Klopa are free for all shops, the Google page is the paid service "Google recenzije" | As in the prototype |
| The shop pays for the discount of its codes, and one order takes one code | As in the prototype. Klopa owes nothing to the shop |
| The minimum of a zone and free delivery look at the food before the discount | As in the prototype. A code never makes an order too small |
| "Once per customer" looks at the account, the phone number and, at a table, the device | Guests at a table have no account. Somebody who clears the browser there can use a code again, which the waiter would see |
| A refused or cancelled order gives the code back | The guest got nothing for it |
| The name of a code cannot be changed, and orders keep a copy of it | Old orders must stay readable after a code is deleted |
| In the venue, stamps and rewards are given by hand | Klopa sends table orders but does not see the bill of a table |
| One stamp a day for each card, and one bill gives one stamp | As in the prototype. It stops most cheating |
| A refused or cancelled order gives the reward back | The guest got nothing for it |
| A line of the log is never changed or deleted. Undo writes a new line | The owner must be able to trust it |
| A printed card moves to the profile with the same phone number | As in the prototype. The guest keeps the stamps. The number is not checked, because there is no SMS |
| Workers in the loyalty page are the real accounts, without a PIN | PINs wait, as the owners decided |
| Reports are calculated from the orders each time, and nothing is stored twice | The numbers always agree with the orders and the cash page |
| A report ends yesterday, and yesterday is compared with the same weekday a week earlier | As in the prototype. Half a day would look like a bad day |
| Reports measure speed only where it is fair | Orders for a chosen time, orders the staff typed in and orders closed by the timer would make the average wrong |
| Managers see the reports, but not what Klopa costs | Only the owner sees prices of Klopa |
| A menu opening counts once until the guest closes the tab, without saving who it was | Enough to see interest, and nothing personal is kept |
| Only the owner buys messages, the manager may send them | Managers do not see prices of Klopa, but they do the daily work |
| Messages are paid also in the free months | As in the prototype: they are bought by number and are not part of the subscription |
| A shop sees how many people got a message, never who | Customers agreed to offers, not to be watched |
| Admin sees the page of a shop but does not buy or send for it | A message in the name of a shop must come from the shop |
| Texts of a shop with a phone number, link, social network or a blocked word are refused and recorded | As in the prototype. Klopa may ignore, warn, or stop the marketing of the shop. Klopa itself may write what it wants |
| Only the owner asks for places on the home page | They cost money, and managers do not see prices of Klopa. A manager sees the results |
| A place is billed in the month of the approval, also in the free months. Stopping it does not change the bill | As in the prototype, and one rule for messages and places |
| Another shop on a position is only "taken" for a shop | Who pays how long is the business of that shop. Admin sees the names |
| Admin opens "Messages" as a tab of marketing | As in the prototype, but with its own web address, because it existed before |
| The light bulb for change suggestions is open to everybody on staging, without a sign-in | The owners want to write quickly from every side. Only Admin reads the list, and a switch hides the light bulb |
| Admin chooses the version when a suggestion is marked as done | The change log is written in the code and cannot know which suggestion it answers. The newest version is chosen already |
| Change suggestions keep no pictures | Automatic ones are often wrong and fill the free database. The place, the address and the element are saved |
| Comments on suggestions are only for Admins, and a comment counts as read when the window with it is closed | The owners talk there about the work. Nobody hears about the own comments, so each owner needs an own Admin account |
| The page "Kasa" (Cash) is called "Stanje" (Balance). Only the name changed; the address `/cash` and the calculation stay | The owners compare it with the main till of the shop, so it must not look like that till |
| The network report counts exactly like the report of one shop | Admin and the owner must never see two different numbers for the same days. A test compares them |
| In the network report, dishes with the same name in two shops stay two dishes | Klopa does not know whether they are the same food. The shop is written beside each one |
| A use of a promo code is successful when the order was completed | Declined and cancelled orders give the code back, and a no-show brought no sale. The limit of a code still counts no-shows and orders in progress, as before |
| After accepting, a shop can no longer decline. It closes the order with an exact outcome and reason | "Declined" would hide that the shop had promised the food. The customer learns what happened |
| A failed order has two sides: the shop could not do it (`unfulfilled`), or the customer did not take or pay it (`noshow`) | Only the second one counts against the customer. After the first, the promo code and the reward come back |
| The customer sees the outcome and its kind, but not the note of the staff | Notes such as "nobody opens" are for the team |
| A table order marked "not completed" is no sale. Older ones were changed too | Before, the reports counted food that nobody got. Older reports can therefore show a little less |
| The shop delivers in a zone only when it is switched on **and** drawn on the published map | A price alone is only preparation. Switching off keeps the price and the border |
| A zone that is off is not replaced by the larger zone around it | Whoever switches off a zone wants no delivery there, not delivery at another price |
| Shops are grouped by `business_id`, never by a name or an owner | Two companies may have the same name, and one owner may have several companies. Each keeps its own invoices |
| The combined report on "Moji objekti" adds dishes with the same name | Every shop has its own menu, so the same pizza is a different dish in each of them |
| "Moji objekti" shows today for every shop, but earlier days only for shops with the service "Reports" | Earlier days are what that paid service sells. Showing them free for all would give it away. Confirmed by the owners on 24 December 2026 |
| "Value of completed orders" and "Confirmed payments" are two numbers | Guests at a table pay at the shop's own till, so Klopa knows the value of the order but not whether it was paid |
| Contacts with a shop extend the notes that were already there. They are never deleted, and every Admin can take one over | One place for everything about a shop. A mistake is marked “Pogrešan unos”, so the history stays reliable |
| One page shows all requests, but the answer stays on the page of its kind | Admin finds everything in one place, and still decides beside the prices, services and free positions. New shops are answered on the page itself |
| Requests of shops are never deleted, and a declined one needs a reason | Whoever asks later must find who asked, who decided and why. The shop sees the reason; for a new shop only Admin does |
| What was not saved in the past is shown as "Nije zabilježeno" | A guess would look like a fact. Only what the activity proves was filled in |
| Deleting an application keeps date, town and decision | The owners want to know what was decided, but not to keep personal data |
