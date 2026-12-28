# The database

What we store and the rules for it. Exact columns are in [SCHEMA.md](SCHEMA.md), written automatically. How to change it: [MIGRATIONS.md](MIGRATIONS.md).

PostgreSQL: Supabase online, PGlite in the folder `.local-db` on our computers. Both get the same migrations.

## Who reads with which rights

| Role in PostgreSQL | Function in `src/db` | For |
|---|---|---|
| `anon` | `asVisitor` | Guests. Only active shops, and only listed columns |
| `app_member` | `asMember` | Staff, owners and Admin. The policies ask `app.user_id` |
| owner of the tables | `systemDb`, `asSystem` | Only sign-in, passwords, limits, new applications, change suggestions, reservations and orders of guests, and everything of customers |

Helper functions for the policies are in the schema `private`, such as `private.manages_branch(id)`.

```
business (the owner's company)
  └─ branch (one shop) ── town
        ├─ business types
        ├─ services: menu, reservations, tables, pickup, delivery
        ├─ menu categories ── dishes ── photo
        ├─ cover photo
        └─ opening hours, closed days
```

```
user ── membership (role) ── business or one of its shops
  └─ sessions, credentials, two_factors: only for sign-in, closed for everybody
applications: requests of new shops, with the answer. An accepted one points to its shop. Admin can delete the personal data, not the decision
audit_log: who did what, when and for which shop. Rows are only added
```

An owner has one membership for the whole business. Everybody else has one for each shop.

A dish has a name and description in Bosnian and English, a price, allergens and labels. When the English text is empty, guests see the Bosnian one. A day without opening hours is closed. Closing earlier than opening means after midnight.

**Drawings and food.** Every dish has a drawing (`art`), shown while there is no photo. The drawing also decides the food group on the home page (`food_types`), unless the shop chose another one or none. A shop has a colour and one to three drawings for its cover. The lists of towns, business types and food are the ones of the prototype.

**Food and cuisines of a shop.** `branch_types` are its business types, `branch_cuisines` its cuisines, and `branch_foods` the food that it has beside the menu. The owner or manager chooses them. `branches.halal` and `branches.prep_minutes` are for the filters of the home page.

**German and Turkish.** `branches.languages` says which ones guests can choose. The texts are in the column `translations` of categories and dishes, for example `{"de": {"name": "Suppe", "desc": "Mit Brot"}}`. A missing text is shown in English. Taking a language away keeps its texts.

**Old price.** `dish_prices` remembers every regular price of a dish. PostgreSQL refuses an old price above the lowest one of the last 30 days, and refuses one for a new dish.

**Daily offer.** A dish with `weekdays` (0 = Sunday) and without a category. Guests see it only on those days, and on the page of the daily offer.

**Draft.** A row in `menu_drafts` means that a draft is open. Its categories and dishes are copies with `draft = true`, and `original_id` names the dish that guests see. Publishing changes the originals in one step, so photos and links stay. `menu_versions` keeps the menu from before the last publishing.

A photo has a small and a large version. A new photo gets a new id. It is deleted together with its dish or shop.

One business can have several branches. Test data: "Test Roma d.o.o." owns Pizzeria Roma, Kafe Panonika and Zlatna Kasika. The last one comes from `supabase/seed-zlatna-kasika.sql`, once, and is not in the tests that count the first 5 shops.

| Shop status | Meaning |
|---|---|
| `pending` | Waits for Admin |
| `active` | Visible |
| `suspended` | Hidden, data is kept |
| `rejected` | Admin said no |

`listed = false` means that the shop opens only by its link or QR code. This is not a secret, only not advertised.

## What Admin adds

| Table | What it holds | Who sees it |
|---|---|---|
| `platform_settings` | One row: rules, switches, filters that are off | Admin. Guests only `english`, `filters_off` and `radius_km` |
| `cities`, `business_types`, `food_types`, `cuisine_types` | The lists. `active = false` hides an entry | Everybody reads, Admin changes |
| `shop_crm` | Contact, billing details and one reminder for each shop | Only Admin |
| `shop_notes` | Contacts of a shop with Klopa (who, how, what, state, who took it over, outcome), and plain notes (`kind` is `note`). The text, person and time of a contact never change. Only a plain note can be deleted | Only Admin |
| `shop_note_steps` | Every step of a contact: who, when and what. Rows are only added | Only Admin |
| `service_requests` | Every request for services: who asked and in which role, what was there before, the answer, who gave it and why. At most one waits for each shop | Owner and managers of the shop, and Admin. They add, Admin answers. An answered row never changes |
| `service_history` | Services and visibility before and after each publishing, by whom and for which request. `complete = false`: from before this was saved | Its staff and Admin. Rows are only added |
| `admin_seen` | When each Admin last opened the notifications | That Admin |

Notifications are not stored. They are read from the applications, shops, requests and reminders of the last 14 days.

A town or type that a shop uses cannot be deleted, only hidden. A food group can: its dishes go back to "automatic". A cuisine can too: it is taken from its shops.

## Reservations

| Table | What it holds | Who reaches it |
|---|---|---|
| `booking_rules` | Rules of a shop: seats, length of a visit, largest group, shortest notice, automatic confirmation | Staff read, owner and manager change |
| `floor_plans`, `shop_tables` | The drawing, and one row for each table. A removed table stays as `removed`, because old reservations point to it | Staff read, owner and manager change |
| `bookings`, `booking_tables` | Reservations and their tables | Owner, manager, waiter and Admin. Not the kitchen or drivers |
| `booking_blocks` | Times without reservations | The same people read, owner and manager change |
| `phone_blocks` | Blocked numbers of one shop. Without a shop it counts for all shops, and only Admin makes it | Owner and manager of the shop, and Admin |

Guests have no rights on these tables. The server works for them in `src/server/guest-bookings.ts` and shows only free times and tables, never a name.

**Two guests, one table.** Everything that takes a table first waits for the lock of its shop (`oneAtATime`), then reads what is free, then saves. So requests for one shop go one after the other.

**The guest without an account.** Each reservation has a secret link. The device keeps it in a cookie, the database only its hash. `branches.paused` lists services that are paused.

## Table orders

| Table | What it holds | Who reaches it |
|---|---|---|
| `option_groups` | Sizes and extras with prices. `dishes.groups` says which dishes use them, `dishes.parts` which ingredients a guest can leave out | Everybody reads the ones of active shops, owner and manager change |
| `order_rules` | Steps, extra screens, limits, sounds, and the times for QR codes | Staff read, owner and manager change |
| `orders` | Orders **and** calls of a table (`kind`: order, waiter, bill), with their step | Owner, manager, waiter, kitchen and Admin. Drivers only their deliveries |
| `order_items` | What was ordered, with copies of names, prices and allergens | The same people |
| `order_log` | Every step with time and person, and the internal notes. Rows are only added | The same people |
| `shop_seen` | When a person last opened the notifications of a shop | That person |

Guests have no rights on orders. The server works for them in `src/server/guest-orders.ts`: it checks the visit, the opening hours, the pause and the price, and shows only whether the table got an answer.

**A visit.** The QR code contains `shop_tables.code`. Scanning it puts the code, the time and a secret into a cookie. The visit ends after `session_minutes`, or when the shop makes a new code.

**No order twice.** Each order has a one-time key (`once`). Numbers count for each shop, under the lock `oneOrderAtATime`.

**Time.** `private.close_by_time` completes orders whose time is over, and calls that nobody closed. It runs before every reading.

`branches.accepting = false` stops all orders of a shop. `branches.paused` stops one service.

## Customers, pickup and cash

| Table | What | Who sees it |
|---|---|---|
| `customers` | Phone, consent and picture of a person who signs in with a code. The name and email are in `users` | Admin, without the picture |
| `password_emails`, `email_codes` | The confirmed email of owners and staff for a forgotten password, and the last code as a hash | Nobody, only the server |
| `newsletters`, `newsletter_receivers` | What Klopa wrote, and who gets it or still waits. The consent and the secret of the link are in `customers` (`news_at`, `news_key`) | Nobody, only the server for Admin, as numbers |
| `favourites` | Shops with a heart | Only the customer |
| `orders` | A pickup order has `channel = 'pickup'`, a name and phone, perhaps `scheduled_at` and `change_from`, and `customer_id` when the customer has an account | As above |
| `cash_days` | The counted money of a closed day | Everybody who works with orders reads, owner and manager close and reopen |

**Payment.** `paid_at` and `paid_by` are apart from the status. The cash of a day counts what was paid on that day. While a day is closed, its payments cannot change.

**How an order ends badly.** `rejected`: declined before it was accepted. `cancelled`: by the customer. `unfulfilled`: accepted, but the shop could not do it, with `reason` (`missing`, `delivery`, `other`). `noshow`: the customer did not take or pay it, with `issue_type`. Only `completed` is a sale.

**What happened later.** `issue_type` and `issue` say why an order failed or was corrected. `issue` is only for the staff. `order_log` keeps every step, payment and correction.

## Delivery

| Table | What | Who sees it |
|---|---|---|
| `delivery_maps` | The place of the shop and up to three borders (`rings`). `version` stops an older window from overwriting a newer map | Everybody, for active shops that deliver. Owner and manager change |
| `delivery_zones` | For each zone: fee, minimum, driving time, free from, and whether it is on (`enabled`) | The same |
| `customer_addresses` | Saved addresses with the point on the map. The last chosen one is in use | Only the customer. Admin sees only the town |
| `orders` | A delivery has `channel = 'delivery'`, its own copy of the address, the point, the zone, the driving time and the fee. `driver` is a name, `failed` a reason | Everybody who works with orders. Drivers: only deliveries that are ready, on the way or just finished |

**Which zone.** A zone counts only when it is on and has a border on the published map. The point decides, not the text of the address. Where zones overlap, the lower number wins. Beyond `radius_km` of Admin nothing is delivered. All rules are in `src/core/delivery.ts`.

**The total** of an order contains the fee. The minimum and the free delivery count only the food.

## Klopa billing

| Table | What | Who sees it |
|---|---|---|
| `packages`, `service_prices` | The price list. Prices without VAT | Packages: everybody. Prices of single services: staff. Admin changes |
| `billing_settings` | Klopa's company, days to pay, VAT, free months. One row | Owners and Admin. Visitors only the number of free months |
| `subscription_lines` | What a shop pays: a package or one service, its own price, from which day and to which day | Owner and Admin. Only Admin changes |
| `shop_billing` | The last free day, and the functions that Admin switched off | As above |
| `plan_requests` | The owner asks for a package, a service or a function. With the package before, who answered and why | The owner adds, Admin answers once |
| `invoices` | One for each shop and month, or one for a company with all its shops, with a copy of all names, prices and both companies | Admin. The owner sees it after it is sent |
| `invoice_shops` | Which shops are on an invoice. The key is shop and month, so no shop is billed twice | Whoever may read the invoice |
| `business_billing` | The company on a shared invoice, and whether it gets one | Admin |

**One month.** Each line costs price × paid days / days of the month, rounded to whole feninga. Days in the free period cost nothing. VAT is counted from the total.

**Changing.** A new package begins today, the old one works and is charged until the end of the month. When Admin publishes other services, the old line ends today instead. A new price list never changes a line that already exists.

**Invoices.** A draft has no number. Sending gives the next number of the year and freezes the invoice. After that only "paid" can change.

**Shared invoice.** With `business_billing.together` the next invoices of a company are one invoice. Each line says its shop, and a line without a shop is for the whole company. VAT is counted once, from the total. A shop belongs to the company it has on the day of preparing. If the company already has a shared invoice for that month, a shop that is left gets its own. A sent invoice stays with its company, also when a shop moves. A line of a package keeps `inside`, the services it had then; older invoices do not have it.

**Company overview.** `companyMonth` in `src/server/invoices.ts` puts all shops of a company together for one month. It takes the lines of invoices that exist and calculates only shops without one. Nothing of it is saved.

**Names.** Admin may change only `businesses.name`. `renameCompany` in `src/server/companies.ts` also changes the name for future invoices where the old one was written.

## Reviews and complaints

| Table | What it holds | Who sees it |
|---|---|---|
| `reviews` | Stars, comment and one reply for an order. One for each order | Everybody, but not the order or the customer. Owners, managers and Admin through their portals |
| `complaints` | What a customer reported to the shop about an order, the status and the last answer | Owners and managers of the shop read and answer. Admin only reads |
| `complaint_steps` | Every step of a complaint: who, when and what. Rows are only added | The same. Only owners and managers add |
| `klopa_cases` | Reports to Klopa from shops and customers, the Admin who has it, the status and the last answer. Also "the shop wants orders outside Klopa" | Admin reads and answers. Owners and managers see only what their shop sent, and only the owner the topic `billing` |
| `klopa_case_steps` | Every step of a report to Klopa. Rows are only added | Admin. The shop sees only the answers |
| `google_reviews` | The Google link of a shop, and whether guests get a reminder | Owners, managers, Admin. Visitors while the function is on |
| `feedback` | Private messages of guests | Only the owner of the shop |
| `shop_counts` | How often the menu was opened (and how often from the QR code of a table), how often the page "How was it?" was opened and how many went on to Google, for each day | Owners, managers, Admin |

Customers write reviews only through `src/server/reviews.ts`, and complaints and reports to Klopa only through `src/server/cases.ts`. No role in the database may add or delete them.

## Promo codes

| Table | What | Who sees it |
|---|---|---|
| `promo_codes` | Codes of a shop with their rules | Everybody reads those that a shop shows and that work today. Staff who take orders read all of their shop, owner and manager change |
| `shop_notices` | One short message above the menu | Everybody reads it for active shops, owner and manager change |

`orders.code` and `orders.code_cut` keep the code and the discount as they were. `total` is already lower. For free delivery `fee` is 0 and `code_cut` is 0.

**A hidden code** never reaches a guest who did not type it. The server checks typed codes in `src/server/codes.ts`, with a limit of tries for each internet address. **The number of uses** is counted from the orders, under the lock `oneOrderAtATime`, so two guests cannot both take the last one.

Everything works only while `private.has_function(shop, 'promotions')` is true: the service `campaigns` is paid and Admin did not switch it off.

## Loyalty

| Table | What | Who sees it |
|---|---|---|
| `loyalty_rules` | How many stamps, where, and the reward of a shop | Everybody reads the programme of an active shop. The protection rules only staff |
| `loyalty_cards` | One card for each guest and shop, in the app or on paper | Staff of the shop. The phone number only through the server, and shortened |
| `loyalty_log` | Every stamp, reward, correction and refused try, numbered for each shop | Staff of the shop. Nobody can change or delete a line |
| `loyalty_checked` | Warnings that somebody has looked at | Owner and manager |
| `loyalty_staff` | Phone numbers of workers | Owner |

`orders.reward_card`, `reward_stamps` and `reward_cut` keep the reward of an order, `reward_back` says that the stamps were returned, and `stamped` that the order gave a stamp.

Cards change only through `src/server/loyalty.ts`, which writes the log in the same step. Everything works only while `private.has_function(shop, 'loyalty')` is true.

## Reports

Reports have no tables. `src/server/reports.ts` reads the orders, dishes and times, and `src/core/reports.ts` calculates. The page works while `private.has_function(shop, 'reports')` is true. The invented orders of the test shops have numbers up to 1000 and come from `supabase/seed-reports.sql`. Real orders begin with 1001.

## Messages to customers

| Table | What it holds | Who reads it |
|---|---|---|
| `message_prices` | The price of one message, by how many are bought at once | Owners and Admin |
| `message_stock` | How many messages a shop can still send | Owner and manager of the shop, Admin |
| `message_purchases` | What the owner bought and when | Owner and Admin |
| `messages` | The text, the group of customers and the promo code | Owner and manager of the shop, Admin |
| `message_receivers` | Who got a message and when it was opened | Nobody through PostgreSQL. The server gives the shop only numbers |
| `muted_shops` | Shops whose messages a customer turned off | Nobody through PostgreSQL, only the customer in the app |

Buying and sending go only through `src/server/messages.ts`, which takes one message off the stock in the same step. Admin gives messages, hides them and changes the price list. A purchase becomes one line on the invoice of its month in `billLines` (`src/core/billing.ts`). Everything works only while `private.has_function(shop, 'messages')` is true.

## Marketing

| Table | What | Who |
|---|---|---|
| `ad_settings` | One row: lengths, automatic approval, starting town, order of the rows, rules for alerts, blocked words | Visitors only the starting town and the order, Admin everything |
| `ad_places` | For each kind of place: is it sold, how many positions, three prices | Admin. The owner sees the prices only through the app |
| `ad_towns` | Own banner prices and own order of the rows of a town | Visitors only the order, Admin everything |
| `ad_banners` | Text and look of banners. Without a shop it is Klopa's own | Visitors only those that are shown now, owner and manager their own, Admin |
| `ad_campaigns` | Requests, and approved places with their time and position. Also who asked and answered, and the terms as `asked` and as `approved`, because the campaign itself may change later | The owner without Klopa's note, the people and the kept terms; Admin |
| `ad_counts` | Views and clicks for each shop, day and kind. No persons | Owner and manager of the shop, Admin |
| `ad_attempts` | Refused texts that advertise past Klopa | Admin, and the shop only answered ones |
| `ad_blocks` | Shops whose marketing Klopa stopped | Owner and manager of the shop, Admin |
| `favourite_alerts` | News for favourites about a new offer of a shop | Owner and manager of the shop, Admin |
| `favourite_alert_receivers` | Who got the news | Nobody through PostgreSQL, only the customer in the app |

`orders.via` remembers which paid place brought the order. `private.shown_ads()` says which places are shown now, without prices and dates. A shop asks only through `src/server/marketing.ts`. A price of 0 is a gift and is not on the invoice.

## Change suggestions

| Table | What | Who |
|---|---|---|
| `suggestions` | What should change, where (words, address, path to the element), type, priority, status | Only Admin. Everybody can write one, but only through the server |
| `suggestion_events` | Comments, and who changed what. Lines are only added | Only Admin |
| `suggestion_seen` | Until which comment an Admin has read a suggestion. Comments of others after it are new. Without a mark, those after the account was made are new | Each Admin only the own marks |

`suggestions.version` is the number in the change log with which a suggestion was done. The numbers are counted from the oldest entry in `src/i18n/changes.ts`, so new entries only go on top and old ones are never removed or moved.

`platform_settings.suggestions` switches the light bulb on and off. `src/server/suggestions.ts` checks the switch and the limits, and decides itself which side, shop and role it was. The typed name proves nothing: only `author_id` says that a signed-in Admin wrote it. Searches in the address are removed before saving, because they can hold a name or a phone number.

## Rules for everything we add

1. Every row of a shop carries `branch_id`.
2. Money in whole feninga.
3. An order keeps its own copy of names and prices.
4. Order progress and payment are separate.
5. History is added, never overwritten.
6. Times in UTC.
7. Every new order carries a one-time key against double taps.
8. Everything that takes a table goes through one lock for each shop, so two reservations cannot get the same table and time.
