# Klopa: everything the prototype can do

Copied from the prototype on 21 December 2026. What is already built in staging is in [PROGRESS.md](../PROGRESS.md).

State of the prototype on 21 December 2026 (commit `6285559`).

This is the checklist for staging. A function that is not on these lists does not exist in the prototype.

| List | Functions |
|---|---|
| [Customer website](01-CUSTOMER.md) | 72 |
| [Business portal](02-BUSINESS.md) | 114 |
| [Admin portal](03-ADMIN.md) | 45 |
| [Shared functions and demo tools](04-SHARED.md) | 7 |

The shared rules, automatic actions and demo-only parts are on this page.

## How to read the lists

- **No.** is the name of the function, for example `B-MENU-3`. Use it in tasks and tests. Do not change numbers later. Add new ones at the end of the group.
- **Phase** is the step of the [roadmap](../ROADMAP.md) in which we build it: 1 foundation, 2 digital menu, 3 reservations, 4 table orders, 5 pickup, 6 delivery, 7 Klopa billing, 8 growth. "–" means that it is only for the demo.
- **In the code** shows where a developer or Claude finds the original.

A function that several phases need, such as the shop page, is listed in the first of them.

"In the code" means the code of the prototype, in the folder `klopa.ba-prototype`.

## Decisions

### Table bills have no button

**Decided on 21 December 2026: Klopa only sends the order to the waiter.**

An older screen showed all tables with their open bills. It is still in the code, but no button opens it. The floor plan and requests from tables replaced it. Without that screen:

- an order that staff enter for a table can be completed, but nobody can mark it as paid
- it therefore does not count as collected money in the cash page
- the guest does not get a loyalty stamp automatically, and cannot use a reward on that bill

The functions are marked **No button leads here** in the [business list](02-BUSINESS.md). The choice was:

| Choice | Meaning |
|---|---|
| Klopa keeps the table bill | Staff see the open bill, mark it as paid and free the table. Cash and loyalty work for tables |
| Klopa only sends the order to the waiter | Payment stays in the shop's own cash register. Simpler, and we remove the old code. Stamps at the table are given by hand |

### Smaller ones

- "Confirm a finished request" also has no button. Staff can correct a wrong one, so it is probably not needed.
- "Did not come" counts only orders. A guest who misses three reservations is not marked as risky. Your block list needs reservations to count too.
- A guest who reserves without an account gets no notification. They see the answer only if they open the page again on the same device. In staging the private link and, later, email solve this.
- When staff decline a table request they choose a reason, but the guest does not see it. The guest is only told to ask a waiter.

## Shared rules

Numbers are the default values. Most can be changed in the settings.

### Orders

| Rule | Value |
|---|---|
| Steps, full | New → accepted → preparing → ready → on the way (delivery) → completed |
| Steps, short | New → in progress → completed |
| Other endings | Declined by the shop, cancelled by the guest, did not come |
| Cancel by the guest | Only while "New" |
| Decline by the shop | Until the order is ready |
| Preparation time | 5 to 90 minutes, chosen when accepting. Five more minutes can be added |
| Expected time for delivery | Preparation time plus minutes of the zone |
| Money | Cash only. "Completed" and "money received" are two separate things for pickup and delivery |
| Quantity | 20 of one dish for a guest, 50 for staff |
| Account | Needed for pickup and delivery. Not needed at a table |

### Requests from a table

| Rule | Value |
|---|---|
| Kinds | Order, call the waiter, bill |
| Steps | Sent → accepted → finished, or declined |
| Session of the guest | 180 minutes |
| Pause between calls / orders | 60 / 30 seconds |
| Reminder / stronger alert / automatic close | 2 / 4 / 30 minutes |

### Reservations

| Rule | Value |
|---|---|
| Steps | Waiting → confirmed → guests seated → finished |
| Other endings | Declined, cancelled, did not come, expired |
| How far ahead | 30 days |
| Shortest notice | 60 minutes |
| Table is kept | 120 minutes, and must end by closing time |
| Largest group | 8 for guests, 60 for staff |
| Guest's time steps / staff steps | 30 / 15 minutes |
| Per guest | One active reservation per shop per day, by account or phone number |
| Choice of table | The smallest free one that fits. Several tables together need staff |
| Automatic confirmation | Off. When on, only with one table and no special table request |
| Reminder | 2 hours before, only with an account |

### Prices, offers and loyalty

| Rule | Value |
|---|---|
| Old price | Never higher than the price used in the last 30 days |
| Delivery price | From the zone in which the pin is. The lower zone number wins |
| Free delivery | From an amount set for each zone |
| Loyalty stamp | One per guest per day, above the smallest bill |
| Reward | Given when the card is full. It returns if the order is declined or cancelled |
| Stopped text | Contacts, links and forbidden words in names, descriptions, messages and replies |

### Klopa's income

| Rule | Value |
|---|---|
| Services per month | Digital menu 9, languages 9, online orders 25, table orders 19, reservations 12, loyalty 15, offers 12, Google reviews 12, reports 12 KM |
| Packages per month | Start 17, Prodaja 59, Sve 99 KM |
| Start | 3 free months |
| Changes during the month | Charged by days |
| Invoice | Draft → sent → paid, or overdue after 15 days |
| VAT | 17%, off at the start |
| Also sold | Paid places (banner, brand, featured, delivery, offers) and messages to customers |
| Commission per order | None. It was removed |

### Who can do what

| Person | In the prototype | In staging |
|---|---|---|
| Guest without an account | Menu, reservation, orders at a table | Same |
| Customer | Orders, addresses, card, reviews, complaints | Same |
| Waiter, kitchen, driver | Only a different screen. Anyone can open it | Own account and only their own shop |
| Owner | A PIN protects loyalty and taking back money | Own account, one or more shops |
| Klopa Admin | One click | Own account with a second check |

## What happens without a button

| Automatic action | Phase |
|---|---|
| A request that nobody accepts gets a reminder, a stronger alert, and is closed in the end | 4 |
| A table order completes when its time ends. Others only if the shop chose that | 4 |
| A replaced or expired table code stops working | 4 |
| Waiting orders change colour before and after the limit | 4 |
| An unanswered reservation expires when its time passes. A confirmed one ends when its time is over | 3 |
| Guests marked as seated keep the table occupied until staff free it, at most 12 hours past the end | 3 |
| Reservation reminder, only for guests with an account | 3 |
| A customer with 3 orders "did not come" is marked as risky. Only Admin blocks | 5 |
| Daily dishes appear only on their days | 2 |
| Opening hours and holidays close the shop | 2 |
| A loyalty stamp is added when the money for the order is received | 8 |
| Guests get a message when a favourite shop has free delivery or at least 10% off, at most once in 7 days per shop | 8 |
| Reminder to rate the shop on Google, 1 hour after the order | 8 |
| A paid place starts and ends by date. A pause moves the end | 8 |
| Invoices become overdue | 7 |

## What only looks real in the demo

These must be built from the beginning. The prototype shows how they should look, not how they work.

| In the demo | What is needed in staging | Phase |
|---|---|---|
| Changing role with one click | Real accounts and permissions | 1 |
| Worker's PIN is only checked in the browser | Check on the server | 1 |
| All data is in one browser. A phone and a tablet do not see each other | Database and live updates | 1 |
| Photos are stored in the browser | File storage | 2 |
| Automatic menu translation from a small word list | Translation service, checked by the shop | Later |
| Emails and SMS are not sent | Email service. SMS only if needed | 3 |
| Notifications are visible only when the page is open | Push notifications | 4 |
| Table code is chosen from a list | Camera of the phone opens the link | 4 |
| Google and email sign-in | Real sign-in | 5 |
| Distance and driving time are estimated in a straight line | Same estimate at first | 6 |
| Invoices are not sent | Email with PDF | 7 |
| Google review page does not open for demo shops | Real link of the shop | 8 |
| Demo clock, test order, reset, examples | Not built | – |

## Removed on purpose

Do not build these again unless you decide so:

- commission per order
- cuisines as a drop-down list on the home page
- daily change of the order of rows on the home page
- driving time and total money spent, shown to the customer

## New in staging, not in the prototype

From your decisions of 21 December 2026. They need their own design:

- one owner with several shops and one overview
- each shop blocks a phone number for itself, and can report it to Klopa. The prototype has only one block, for all shops
- private link to change or cancel a reservation without an account
- log of everything that Admin does
- several accounts for one shop
