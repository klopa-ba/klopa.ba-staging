# Change log

Do not edit this page. It is written from `src/i18n/changes.ts` with `npm run progress`. The same list is in the Admin portal under "Promjene".

## 52. New shop: Zlatna Kasika (2026-12-28)

- **Guests:** The restaurant Zlatna Kasika in Tuzla is on the home page, with a menu of 25 categories and 277 items in Bosnian and English. Pizza, ćevapi, water and draught beer have sizes, and tea, cappuccino and pancakes a choice of flavour or filling.
- **Business:** Zlatna Kasika belongs to Test Roma d.o.o., so the owner of that company sees it at once among the shops. For now it has only the digital menu, without opening hours and allergens.
- **Business:** In the settings every shop can enter its Instagram and Facebook. Guests see them beside the phone number.
- **Admin:** Admin can change the Instagram and Facebook of a shop on the page with the data of the shop.

## 51. Newsletter (2026-12-28)

- **Admin:** Marketing has a new tab “Newsletter”. You write a draft in Bosnian, and in English if you like, send a test to the test inbox and then send it to everybody who agreed. At most 60 emails in 24 hours, and you continue the rest tomorrow.
- **Guests:** A customer can switch on the Klopa newsletter at the first sign-in or in the profile. Nobody is switched on in advance. It is separate from the offers of shops inside the app.
- **Guests:** Every newsletter has a link to unsubscribe, which works without signing in. For now it arrives only in the shared test inbox.

## 50. Forgotten password (2026-12-28)

- **Business:** On the page “My password” owners and staff can add their email and confirm it with a code. If they forget the password, they choose “Forgot your password?” on the sign-in page and get a code for a new one at that email.
- **Business:** A new password with a code signs out all devices and appears in the activity. When the owner or Klopa sets a new password for somebody, that person confirms their email again.
- **Guests:** A customer without Google can set a password, at the first sign-in or later in the profile. It is optional. A profile with a password no longer opens with the code on the screen, and the code for a forgotten password comes by email.
- **Guests:** For now these emails arrive only in the shared test inbox. So a profile with an invented email cannot get a code for a new password.

## 49. Emails about orders and reservations (2026-12-28)

- **Guests:** When the venue accepts a pickup or delivery order, the guest gets one email as a receipt: the dishes, the expected time and the amount to pay. If the venue declines it, the email gives the reason. Everything else is followed in the app, without more emails.
- **Guests:** The sign-in code is on the screen again for everybody and is no longer sent by email. For now emails arrive only in the shared test inbox.
- **Guests:** In the reservation form a guest can enter an email and gets the answer of the venue there: confirmed or not possible, with the reason. The venue does not see the address, and it is deleted 30 days after the visit.

## 48. The first real emails (2026-12-28)

- **Guests:** Whoever signs in with the address of the shared test inbox gets the code in a real email and not on the screen. For invented addresses the code stays on the screen. It works once the owners connect the service Resend.

## 47. Live orders on a phone (2026-12-28)

- **Business:** On a phone the statuses are one below the other, and you swipe left and right through the orders of each one. The newest is the first on the left. A card has the number, the table (blue), pickup (yellow) or delivery (red), how many dishes, how long the order waits and in how many minutes it is ready.
- **Business:** On a phone the statuses have a colour and a picture: new is red, in progress yellow, completed green. Completed shows the last 10 pickups and deliveries, and the unpaid ones have a button on the card to confirm the payment.
- **Business:** A call for a waiter and a request for the bill are finished as soon as somebody takes them. There is no second tap on “Done” any more.
- **Business:** A tap opens the whole order. The staff checks it first, chooses the time and then accepts or declines it. The same window moves the order to the next step.
- **Business:** The new page “Recent orders” shows the orders of today and yesterday with the total of the completed ones. Open it on a phone, from “Live orders”.
- **Business:** On a phone the sounds and the way of working are behind the first button on the left, with a cog wheel. The filters have pictures now, too. On a computer and a tablet the columns stay the same.

## 46. Comments and notifications on suggestions (2026-12-26)

- **Admin:** The table “Suggestions” has a column “Comments”: how many there are, who wrote last and when. Red “new: 2” means that you have not read them yet. A click opens the conversation.
- **Admin:** The bell tells about a new suggestion, a new comment and a new status. A click opens that suggestion. There is none for your own work, so everybody needs an own Admin account.
- **Admin:** The window of a suggestion has three parts: “Comments”, “Details” and “History”. Comments look like a conversation, and new ones are marked.
- **Admin:** The button “New comments” shows only suggestions with unread comments. The one with the last activity comes first, and you can change the order.
- **Admin:** An open Admin page looks for news by itself every minute.

## 45. A simpler shop page (2026-12-25)

- **Guests:** Choose delivery or pickup in the cart. Delivery zones now appear directly on the shop page map, without opening a window.

## 44. The bell opens a small window (2026-12-25)

- **Guests:** A click on the bell opens a small window with the last 8 notifications. At the bottom is the button “See all notifications”.
- **Business:** A shop has the same window, separate for each shop. A click on a notification goes straight to the orders, reservations or reviews.
- **Admin:** Admin has the same window. When there are more than 8 new ones, it says how many are left, and the number on the bell stays until you open all notifications.

## 43. Choice of shops and a combined report (2026-12-25)

- **Business:** On the page “My shops” you now choose shops with tick boxes. Tick all or only some, e.g. the second and the fourth, and all numbers are the total of the ticked ones.
- **Business:** For the chosen shops together you also see sales by day or hour, when orders come in, the top 10 dishes and menu visits. A shop needs the service “Reports” for this.

## 42. Change suggestions in a table (2026-12-25)

- **Admin:** The page “Suggestions” is now a table with columns: number, suggestion, side, type, priority, status and who sent it. The button “Details” opens the rest, and every row still has its tick box.

## 41. Longer suggestions, connected with the changes (2026-12-25)

- **Admin:** The description, reason, note and comment of a suggestion can now have up to 10,000 characters, and the field grows while you write.
- **Admin:** When you mark a suggestion as “Done”, you choose the version in which it was done. The newest one is already chosen.
- **Admin:** The page “Changes” shows the suggestions done in each version, and a click on the number opens the suggestion.
- **Guests:** The light bulb for suggestions takes the same long description.
- **Business:** The light bulb for suggestions takes the same long description.

## 40. Company overview for every month (2026-12-25)

- **Admin:** The new page “Company overview” shows all shops of a company together, by month, for the last two years. It is always there, also when separate invoices were already sent.
- **Admin:** The overview can be printed or saved as a PDF. It has no number and is not an invoice, but lists the invoices of that month and their status.
- **Admin:** A printed invoice is now on one white page, without an empty second page.

## 39. Clearer shared invoices and names of companies (2026-12-25)

- **Admin:** At the top of the page “Invoices” are the companies with several shops. It says whether one invoice is on, and “Set up” opens the setting.
- **Admin:** The page of a company shows the cost by shop and by service for the current month, also before you switch on one invoice.
- **Admin:** On the page of a company you can change the name of the company and of the owner. The username and sent invoices stay the same.
- **Business:** The shared invoice has an overview of the cost by shop and by service at the top.
- **Business:** New invoices say which services a package includes.

## 38. One invoice for several shops (2026-12-25)

- **Admin:** On the page of a company you can switch on one monthly invoice for all its shops. It is off at the start.
- **Admin:** The shared invoice shows the lines and total of each shop and the total amount. A discount can be for one shop or for the whole company.
- **Admin:** No shop can be billed twice for the same month. Invoices that were already sent stay the same.
- **Business:** The owner finds the shared invoice on “My shops”, and also at each shop, with the part that is for this shop.

## 37. Orders that failed and delivery zones (2026-12-25)

- **Business:** After a shop accepts an order, the button “Decline” is gone. The button “Did not succeed” closes the order with the exact outcome and reason.
- **Business:** It makes a difference whether the shop could not finish the order or the customer did not take or pay it. Only the second one is noted for the customer.
- **Business:** A failed order is no sale. This now also holds for earlier table orders marked “not completed”, so older reports can be a little lower.
- **Business:** Each delivery zone has a switch. The price and boundary stay saved while the zone is off.
- **Business:** Each zone says whether the price is saved, whether it is drawn on the map and whether customers can order.
- **Guests:** The customer sees what happened to an order: not fulfilled, not delivered or not paid, and why. They also see when a delivery has not succeeded so far.
- **Guests:** Delivery is offered only in zones that are switched on and drawn on the map.

## 36. Complaints of customers and reports to Klopa (2026-12-24)

- **Guests:** A problem with an order now goes to the shop, not to Klopa. Before sending you see who gets the report, and later its status and answer.
- **Guests:** A report that a shop wants orders outside Klopa still goes only to Klopa. The shop does not see it.
- **Guests:** New page “Help and reports”: report a problem with Klopa and follow all your reports. The link is at the bottom of the page and in the profile.
- **Business:** New page “Customer complaints”: new, in progress and solved, with a link to the order, the answer and the history. The owner and manager answer.
- **Business:** New page “Help from Klopa”: the shop sends a problem to Klopa and sees the status and the answer. Only the owner sees a report about the invoice.
- **Admin:** New page “Reports to Klopa” for problems of shops and customers with the platform: who sent it, who has it, the answers, the outcome and all steps.
- **Admin:** “Complaints” are now “Complaints to shops”: how often customers complain about each shop, about what and how it changes. Admin no longer answers there.

## 35. Network report and use of codes (2026-12-24)

- **Admin:** The new page “Network report” adds up all shops: the value of completed orders, the number by type, dishes sold and confirmed payments.
- **Admin:** You choose the period, the view by shop or by company, and only one company or shop. The rows of the table always give the total.
- **Admin:** Declined, cancelled and no-show orders are kept apart and do not raise the sales.
- **Business:** On the page “Offers and codes”, the new view “Use of codes” shows how often each code was used successfully in a period and how much discount it gave.
- **Business:** Below are the orders with a code: number, date, discount and status. The name and phone number of the customer are shortened.

## 34. Several shops together (2026-12-24)

- **Business:** The page “My shops” now adds up the numbers of all your shops. Choose all, one or any combination.
- **Business:** You see the value of completed orders, the number of orders by type, deliveries and confirmed payments, for today and for the chosen period, in total and by shop.
- **Business:** Only orders entered in Klopa count. For earlier days a shop needs the service “Reports”, as before.
- **Admin:** On the page “Shops”, the new view “By company” shows every company with its owners and all of its shops. It can be searched.
- **Admin:** Every company has its own page, and one click on the page of a shop leads to its company.
- **Admin:** Two companies with the same name are not joined, but get a warning. Other companies of the same owner are shown separately.

## 33. Contacts with a shop (2026-12-24)

- **Admin:** On the page of a shop, the tab “Notes and history” is now called “Contacts and history”. There you write down who contacted Klopa, how, when and what they asked.
- **Admin:** You choose the person among the owners, managers and workers of that shop. If they have no account, you type the name, and it stays marked as not confirmed.
- **Admin:** Every Admin can take over a case, add a next step or an addition, solve it and open it again. Every step shows who did it and when.
- **Admin:** A contact is not deleted. A mistake is marked as “Wrong entry” and stays visible. Plain notes can still be deleted.
- **Admin:** Open contacts are shown at the top of the page of the shop and in the list “Waiting for you” on the first page.
- **Admin:** Earlier calls, emails and visits are now among the contacts. Whatever was not saved then says “Not recorded”.

## 32. All requests in one place (2026-12-24)

- **Admin:** The page “Requests” now shows new shops and everything existing shops ask for: services, subscription and marketing. Those waiting for an answer come first, the answered ones are below.
- **Admin:** You can choose new or existing shops, the type and the status, and search by shop, company, person or phone.
- **Admin:** You accept and decline new shops on the same page. For the others, “Open and answer” leads to the page where the decision was made until now.
- **Admin:** The number beside “Requests” in the menu now counts everything that waits for an answer, not only new shops.
- **Admin:** For marketing, Klopa now remembers who asked, what exactly was requested, what was approved and who decided.

## 31. History of shop requests (2026-12-24)

- **Admin:** “Shop services” shows for every request who asked and in which role, what was there before, what was requested, who decided and what was published in the end. Requests are no longer deleted, and replaced ones stay with the mark “Replaced”.
- **Admin:** When you decline a request for services, a subscription, a paid place or a new shop, you have to write a reason.
- **Admin:** Answered subscription requests stay on the page “Plan and invoices”.
- **Admin:** “Delete data” on an application of a new shop deletes the names, phone number, address, description and reason, and the date, town and decision stay. Before, everything was deleted.
- **Admin:** Old records say “Not recorded” for everything that was not saved then.
- **Business:** The owner and manager get a notification when Klopa answers a request for services, with the reason if it was declined. The history is on the page “Services and QR codes”.
- **Business:** On the page “Plan and invoices” the owner sees earlier subscription requests and their answers.

## 30. Changes from the meeting, first step (2026-12-24)

- **Admin:** Fixed in Customers and other lists: the chosen filter no longer jumps back to “All” when you type a search at the same time, and the typed search is not lost.
- **Admin:** Fixed: you also find a customer when you type the number as +387 61… or 00387 61…
- **Admin:** The page of a shop now says “Edit shop” instead of “Edit for the shop”.
- **Business:** “Cash” is now called “Balance”. The calculation is the same, and the page says more clearly that it shows only money recorded through Klopa.
- **Business:** Fixed: you also find loyalty cards by a number typed with +387, and in the reports the chosen period and order type no longer undo each other.

## 29. Change suggestions (2026-12-24)

- **Guests:** Every page has a yellow light bulb. Click it, choose an element, a section or the whole page, and write what should change.
- **Business:** The same light bulb is on the pages of a shop. It also works on a phone and in open windows, and it can be dragged aside.
- **Admin:** New page “Change Suggestions” in the menu: all suggestions with their place, priority, status, comments and history.
- **Admin:** “Copy for plan” copies the chosen suggestions as tidy text, and “Open and show the element” leads straight to the place.
- **Admin:** At the bottom of the same page the light bulb can be switched off for everybody.

## 28. Safer forms (2026-12-24)

- **Guests:** Fixed: if you press a button before the page has loaded, the password and other details can no longer end up in the web address.

## 27. New look, fifth part: Admin (2026-12-24)

- **Admin:** Tables are calmer: “Block” and “Send” in the rows are no longer red boxes. Red stays for the main button of a page.
- **Admin:** Overview of the platform and of a shop: the amounts in KM are larger and the other numbers smaller.
- **Admin:** Shops and orders: the search has its own line with the filters below it. The name of a shop fits in one line.
- **Admin:** Forms: fields are as wide as they need to be. The prices of single services are in two columns.
- **Admin:** On a phone, tabs with long names slide sideways and do not break into three lines.

## 26. New look, fourth part: pages of a shop (2026-12-24)

- **Business:** Live orders: the cards are shorter and easier to scan. The number and the time left are in the first line, and the next step is a large button.
- **Business:** Kitchen and driver: a larger order number and larger buttons. In the kitchen the dishes are written larger too.
- **Business:** Menu: the buttons beside the dishes are quieter, so you see dishes and prices first. On a phone everything fits in two lines.
- **Business:** Daily offer: a day without dishes is only one line.
- **Business:** Settings and packages: the buttons on the cards are dark. Red stays for the main button of a page.
- **Business:** Fixed: in the reports the small chart no longer covers the comparison with the time before.

## 25. New look, third part: reservations (2026-12-23)

- **Business:** In the list of reservations the time, guest, table, status and buttons are always in the same place. On a phone the buttons use the full width.
- **Business:** “Reservation rules” and “Blocked numbers” open with a click anywhere on the row.
- **Business:** The floor plan and the calendar are calmer: the edges of fields are easier to see, and only the main button at the top is red. The colours of the tables are the same: green, yellow, red.
- **Business:** Delivery zones have calmer colours, on the map and in the table. Customers see the same ones.
- **Business:** Fixed: in the calendar, the window of a guest who is already seated closes again with “Close” and ×.

## 24. New look, second part: ordering (2026-12-23)

- **Guests:** The page of a shop has one width from top to bottom, so three dishes fit in a row on a computer. The menu starts sooner.
- **Guests:** On a phone the shortcuts (Reservations, Menu, Opening hours) are one sliding row instead of three rows.
- **Guests:** In the window of a dish the price is larger, the chosen size and extras are coloured, and a row is easier to tap.
- **Guests:** Cart and order tracking: a clearer receipt, a larger total and a larger time.
- **Guests:** When a guest scans the code on a table, the picture of the shop is lower on a phone and the reservation button is no longer red. The functions are the same as before.

## 23. New look, first part (2026-12-23)

- **Guests:** The home page is clearer: a larger title and search, calmer categories and shop cards. On a tablet the drawing no longer covers the button “Find food”.
- **Guests:** The arrows beside a row are shown only when there are more cards.
- **Business:** On the overview of a shop the title comes first, the numbers are larger, and the figures about the menu have their own row. Only the main button is red.
- **Business:** On a phone the head takes two rows instead of three, and on a tablet one.
- **Admin:** Buttons, fields, cards, tables and windows look the same in all three portals. The edges of fields are easier to see. The functions are the same as before.

## 22. Marketing and the home page (2026-12-22)

- **Guests:** Banners are at the top of the home page, and below them sliding rows: featured brands, featured shops, free delivery and deals. Paid places are marked “Promoted”.
- **Guests:** Featured shops come first in the list, with a star. Every town has its own banners and its own order of the rows.
- **Guests:** When a favourite shop starts free delivery or a bigger discount, the customer sees it under the bell, in “Offers”. Only if offers are switched on in the profile.
- **Business:** New page “Promote on Klopa”. The owner chooses the place, length, start and position, and for a banner also the text, picture and colour. Klopa approves, and only then it goes on the invoice.
- **Business:** For each place you see how many people saw and opened it, how many ordered and the sales. The reports show it too. A manager does not see prices.
- **Business:** A phone number, a link, social networks and advertising in a name can no longer be saved in the texts of a shop. Klopa sees every attempt.
- **Business:** The test shops got a few places as a gift, for 60 days.
- **Admin:** New page “Marketing” with seven tabs: overview with income and results, requests, positions by town, campaigns with a six week plan, messages, protection and settings. “Messages” are now here.
- **Admin:** A request can be approved, changed or declined with a reason. A campaign can be paused, extended, moved to another position, stopped or given as a gift.
- **Admin:** Klopa's own banners, prices and number of places, blocked words and news for favourites are edited in marketing. Marketing of a shop that breaks the rules can be stopped.
- **Admin:** The overview also shows the income from promotion and messages, and the requests and attempts that wait.

## 21. Messages to customers (2026-12-22)

- **Business:** New page “Messages”. The owner and the manager send a message to all customers, to regulars or to those not seen lately. Before sending you see how many people get it and what it looks like.
- **Business:** The owner buys messages at once, without waiting. The more they buy at once, the less one costs. The amount goes on the monthly invoice, also in the free months.
- **Business:** For each sent message you see how many people got and opened it, how many ordered within 3 days and the sales. The reports show it too. Names are not shown.
- **Business:** Three test shops got a few messages as a gift.
- **Guests:** Messages of shops arrive under the bell, in “Offers”, only for customers who switched offers on in the profile.
- **Guests:** Below a message one tap turns off the messages of that shop, and another turns them on again.
- **Admin:** New page “Messages”: all sent messages with a search and hiding, sales for each shop, giving messages and the price list.
- **Admin:** Bought messages are a line of their own on the invoice of the shop. The function can be switched off on the tab “Functions”.

## 20. Reports (2026-12-22)

- **Business:** New page “Reports” for the owner and manager: sales, number of orders, average and lost orders for yesterday, 7, 14 or 30 days, compared with the period before. It must be in the subscription.
- **Business:** You see where sales come from, on which hours and days orders arrive, what sells best and worst, and how often guests with a profile return.
- **Business:** The report also measures the speed of the kitchen, deliveries on time for each zone, sales for each table, what promo codes brought and why orders were lost.
- **Business:** The table by day can be downloaded for Excel. Only the owner sees what Klopa costs in that period.
- **Business:** Openings of the menu are counted, and separately those from the QR code on a table. Today's number is on the page “Overview”.
- **Business:** Three test shops got invented orders of the last two months, so the reports have something to show.
- **Admin:** “Reports” can now be added to the subscription of a shop and switched off on the tab “Functions”. The use of services also shows openings of the menu.

## 19. Loyalty: stamps and rewards (2026-12-22)

- **Guests:** A guest with a profile collects stamps. The card with the number of stamps is on the page of the shop and in the profile.
- **Guests:** “Show card” opens a QR code, the card number and a code for the waiter that changes every minute.
- **Guests:** When the card is full, the reward is ticked in the cart and taken off the bill at once. If the order is cancelled or refused, the stamps come back.
- **Business:** New page “Loyalty”. The owner chooses how many stamps are needed, where guests get them and what the reward is: an amount, a percentage or a dish. It must be in the subscription.
- **Business:** The stamp for an online order is added by itself when the order is completed and the money is marked as received. In the venue a worker adds it, with the bill number, at most one a day for each card.
- **Business:** A guest without the app can get a printed card. When they later open a profile with the same phone number, the card moves there.
- **Business:** The owner and manager see a log of all stamps and rewards, can download it for Excel and undo a stamp given by hand. Unusual changes are marked.
- **Business:** A promo code can now be only for guests with a loyalty card.
- **Admin:** “Loyalty” can now be added to the subscription of a shop and switched off on the tab “Functions”.

## 18. Promo codes and the message of a shop (2026-12-22)

- **Guests:** A promo code can be typed in the cart. The discount is shown on the receipt at once, and when a code does not work, the page says why.
- **Guests:** The page of a shop shows its message and its codes. One tap puts a code in the cart, even before the first dish.
- **Guests:** Codes that work only at the table are also shown online, with an invitation to come in.
- **Guests:** The filter for offers on the home page also finds shops with a code for online orders.
- **Business:** New page “Offers and codes” for the owner and manager: percent, amount or free delivery, with a smallest order, an end date, a number of uses and “once per customer”. It must be in the subscription.
- **Business:** For each code you choose where it works: online, in the venue or both. You see how often it was used and how much discount was given.
- **Business:** A code can be hidden: it is not on the page, the shop sends it to guests itself.
- **Business:** Staff can add a code in “New order”. “All orders” can be searched by code.
- **Admin:** “Offers and codes” can now be added to the subscription of a shop and switched off on the tab “Functions”. The overview of a shop shows the number of orders with a code.

## 17. Reviews and complaints (2026-12-22)

- **Guests:** Customers can rate a completed order with 1 to 5 stars and a comment, once for each order.
- **Guests:** Ratings are shown on the home page and on the page of the shop, with the replies of the shop. Shops can be filtered and sorted by rating.
- **Guests:** A problem can be reported next to an order, for example a missing dish. The customer sees the answer of Klopa there.
- **Guests:** New page “How was it?”: a review on Google or a private message to the owner. Every guest sees both options.
- **Business:** New page “Reviews”: the owner and the manager read ratings and reply. Everybody sees the reply, and it cannot be changed.
- **Business:** New page “Google reviews”: the link, a QR card to print, a reminder for the guest an hour after the order, and the number of visits. It must be in the subscription.
- **Business:** Only the owner reads the private messages of guests, not the manager and not Klopa.
- **Admin:** New page “Complaints”: Klopa reads the reports of customers, changes the status and writes the resolution that the customer sees.
- **Admin:** When a customer reports that a shop wants orders outside Klopa, only Klopa sees it, not the shop.

## 16. Packages, free months and invoices of Klopa (2026-12-22)

- **Business:** New page “Plan and invoices” for the owner: what the shop pays, the bill for this month, all plans and prices, and invoices that can be printed.
- **Business:** The owner can request another plan or a service. Nothing changes until Klopa approves, and the answer and new invoices arrive under “Notifications”.
- **Business:** When the owner asks for other services, the current and the new monthly price are shown. Managers and staff do not see prices.
- **Business:** The daily offer, menu languages and the cash page work only when they are in the subscription and switched on. Otherwise the page says why, and the owner can request them.
- **Admin:** New page “Invoices”: at the end of the month prepare the invoices of all shops, add a line or a discount, send them and mark the paid ones. The list can be downloaded for Excel.
- **Admin:** A sent invoice can no longer be changed or deleted. No email is sent yet: the shop sees the invoice in its portal.
- **Admin:** New page “Plans and prices”: names, prices and services of the three plans, the price of each service and the number of free months.
- **Admin:** Every shop has a tab “Plan and invoices” with agreed prices and the free period, and a tab “Functions” with switches.
- **Admin:** The list of shops shows the plan, the bill of this month and the debt, and can show who is late and whose free period ends. The first page shows turnover and income.
- **Admin:** The settings have Klopa's details for invoices, the days to pay and 17% VAT, which is off at the start.
- **Guests:** Above the registration form it says how many months are free and where the prices start.

## 15. Delivery: zones, addresses and the driver (2026-12-22)

- **Guests:** Customers save an address and mark it on a real street map. They can have several, and later just choose one.
- **Guests:** Food can be ordered to an address. The cart shows the zone, the delivery price, the minimum, the time and how much is left until free delivery. Outside the zones nobody can order.
- **Guests:** The page of a shop has the zones on a map and a table of prices. Customers see which zone is theirs.
- **Guests:** The home page has new filters: free delivery, distance and delivery time. Shops can be sorted by cheapest delivery and by nearest.
- **Guests:** People with a saved address see only shops of that town. The choice of towns is then no longer shown.
- **Business:** New page “Delivery zones”: the owner or manager draws up to three zones on the map and enters a price, minimum, driving time and free delivery for each.
- **Business:** Deliveries arrive under “Live orders” with the address, the zone and a link to Google Maps. The new column “On the way” shows what the driver has taken.
- **Business:** New screen “Driver”: address, phone, route, delivered, failed delivery and payment. The account of a driver sees only deliveries. The screen is switched on under “Services”.
- **Business:** “New order” also takes a delivery by phone. The cash page shows the delivery fees separately.
- **Admin:** Admin opens the zones and the driver screen as the shop, sees the town of a customer and can switch the new filters off. The list of customers does not show the street.

## 14. Sign-in with Google (2026-12-21)

- **Guests:** Customers can sign in with the button “Continue with Google”. The first time they only enter the phone, the name is already filled in. The button appears when the owners switch Google on.
- **Guests:** A profile that uses Google can no longer be opened with the code from the screen. Accounts of shops and Admin still have a username and password.

## 13. Pickup, customer profile and cash (2026-12-21)

- **Guests:** Customers sign in with an email and a code, and enter their name and phone the first time. On the test site the code is shown on the screen, because we send no emails yet.
- **Guests:** Food can be ordered for pickup: as soon as possible or at a chosen time up to two days ahead. Payment is in cash, and customers can say which banknote they bring.
- **Guests:** Customers follow the order step by step, can cancel it until the shop accepts it, and order the same again with one tap.
- **Guests:** New pages: My orders, Favourites, Profile with a picture, and Notifications. On a phone they are in the bar at the bottom.
- **Business:** Pickup orders arrive under “Live orders” with name, phone, time and change. The board can be filtered by kind of order.
- **Business:** After pickup the payment is confirmed separately. A mistake can be corrected, and the order keeps who did it and why.
- **Business:** The button with a flag marks that the customer did not come. A completed order can go back to preparation.
- **Business:** New page “Cash” for owners and managers: expected cash of the last 14 days, counted money, the difference and closing the day. It counts only pickup.
- **Business:** “New order” also takes pickup by phone. “All orders” can be searched by phone and kind, and shows earlier orders of the same customer.
- **Business:** Pickup has its own pause, its own waiting limit and, if you want, completion by time.
- **Admin:** “Customers” shows orders, money spent, cancelled and not picked up. A customer is now risky from 3 orders that were not picked up, no longer from 3 missed reservations.

## 12. All accounts in Admin (2026-12-21)

- **Admin:** New page “Accounts”: all owners and staff of all shops, with a search. Admin can set a new password for them or turn the account off.
- **Admin:** The button “New Admin” adds one more Admin. You also enter your own password for it.
- **Business:** The owner sees under “Activity” when Klopa changed a password or turned an account off.

## 11. Table orders (2026-12-21)

- **Guests:** Guests scan the QR code on the table, choose dishes and send the order to the waiter. No account or app is needed.
- **Guests:** With a dish guests choose the size and extras, leave out ingredients and write a note. The price changes at once.
- **Guests:** Guests can call the waiter or ask for the bill, and see when the order is accepted and when it will be ready. They pay in the shop, not through Klopa.
- **Business:** New page “Live orders”: new orders and calls arrive by themselves, with a sound, an allergy warning and a colour when a guest waits too long.
- **Business:** Separate screens for the waiter and the kitchen. Switch them on at the page “Services and QR codes”.
- **Business:** New page “Tables”: add tables, print QR codes, make a new code and set the rules for orders from tables.
- **Business:** “New order” for guests without a phone, “All orders” with search, notes and printing, and a bell with notifications.
- **Business:** The menu has new “Options and extras”: sizes and extras with prices that you attach to several dishes.
- **Business:** The switch “Taking orders” at the top stops all orders. On the dashboard you can pause only table orders.
- **Admin:** New page “Orders”: the orders of all shops, with a search by town, shop, status and date.

## 10. Reservations (2026-12-21)

- **Guests:** Guests reserve a table on the page of the shop without an account: number of guests, day, time, name and phone.
- **Guests:** Guests can choose an area or a free table on the floor plan.
- **Guests:** New page “My reservations”: the answer of the shop, changing, cancelling and a private link for another device. We do not send messages to guests yet.
- **Business:** New page “Reservations”: new requests, list, live view, calendar and table editor. The number in the menu shows how many requests wait.
- **Business:** Staff confirm, decline, choose tables, enter guests who call and note who arrived or did not come.
- **Business:** Two guests cannot get the same table at the same time.
- **Business:** The owner and manager set the rules, block times and phone numbers, and pause reservations. The kitchen and drivers do not see guests.
- **Admin:** New page “Customers”: who reserves, who did not come and which numbers shops reported. Klopa can block a number in all shops.

## 9. German and Turkish menu, cuisines and new filters (2026-12-21)

- **Business:** New page “Menu languages”: add German or Turkish and see how much is translated.
- **Business:** You write the translations yourself, and the button “Translate automatically” fills in well-known dish names. Every language has its own QR code.
- **Business:** In the settings the shop itself chooses its types, food that is not on the menu, cuisine types, halal and the usual preparation time.
- **Guests:** Guests choose the menu language on the page of the shop and on the daily offer.
- **Guests:** New filters: offers, price range, preparation time, cuisine type and halal. Shops can be sorted by preparation time.
- **Guests:** The filter Vegetarian now also shows dishes labelled Vegan.
- **Admin:** The list “Cuisine types” and five new filters that can be switched off.

## 8. Admin portal and documents for continuing the work (2026-12-21)

- **Admin:** New first page “Platform dashboard”: numbers, changes per day, what waits for you and the most active shops.
- **Admin:** A bell with notifications: new registrations, new shops, requests and reminders.
- **Admin:** The list of shops is now on the page “Shops”. It shows who asks for services, who has a reminder and who has not changed anything in 14 days.
- **Admin:** The page of a shop has tabs: overview, services, details, notes and history. Klopa can also edit the menu, the daily offer and the settings for the shop.
- **Admin:** “Open as the shop” shows the portal as the shop sees it. The owner sees in Activity that Klopa was there.
- **Admin:** Town, type, logo and colours of a shop can be changed, and there are contact and billing details.
- **Admin:** New page “Categories and towns”: adding, hiding, ordering and deleting, and the filters that guests see.
- **Admin:** New page “Platform settings”: rules, approval of new shops and the English language.
- **Business:** The owner or manager can ask for other services. Klopa publishes them after an agreement, and the shop sees the history.
- **Guests:** Shops in a hidden town are not in the search, and their link and QR code still work.

## 7. The look of the prototype and the list of progress (2026-12-21)

- **Guests:** The home page, the shop page, the daily offer and the registration look like in the prototype.
- **Guests:** Choosing the type of shop and food with pictures, and a window with filters. The search works while typing.
- **Guests:** A dish without a photo has a drawing. Touching a dish opens a window with the description and allergens.
- **Business:** Side menu, choice of the shop at the top and a new home page of the shop.
- **Business:** Menu: adding, editing and deleting dishes and categories opens in a window, without leaving the page. The star adds a dish to the recommended ones.
- **Business:** A dish has a drawing and a kind of food by which guests find it on the home page.
- **Business:** New page “Services and QR codes”. The card can be printed four times on one sheet.
- **Admin:** List of shops with filters by service, visibility, town and status.
- **Admin:** New page “Progress”: all functions of the prototype, what is finished and what is missing.
- **Admin:** The page “Changes” has a filter: guest, business, admin.

## 6. Reduced prices, daily offer and menu draft (2026-12-21)

- **Guests:** The old price is crossed out beside the new one, and a highlighted note is below the dish.
- **Guests:** The daily offer is at the top of the menu, and has its own page for the whole week.
- **Business:** Old price and highlighted note for a dish. The old price cannot be higher than the regular one of the last 30 days.
- **Business:** New page “Daily offer”: dishes for chosen days, link and QR code.
- **Business:** A new menu can be prepared as a draft, previewed, published or discarded. The previous menu can be brought back.
- **Business:** Search for dishes on the menu page.
- **Business:** The buttons for a new dish, a new category, editing and deleting are visible right on the menu page, also in a draft.

## 5. Registering a shop (2026-12-21)

- **Guests:** A new shop applies with a form. The link is at the bottom of the home page.
- **Admin:** A page “Requests” with the number of new ones. Admin accepts or rejects, and can delete the data afterwards.
- **Admin:** When accepting, the form for a new shop is already filled in, with a suggested username and password.

## 4. Photos and search (2026-12-21)

- **Guests:** Search for shops and dishes while typing, also without special letters.
- **Guests:** Choose a town. The choice is remembered.
- **Guests:** Filters: open now, business type, service, vegetarian, vegan and gluten-free.
- **Guests:** Photos of dishes and shops. A tap on the photo of a dish opens the large one.
- **Business:** The owner and manager add, change and delete the photo of a dish and the cover photo of the shop.

## 3. Digital menu, first part (2026-12-21)

- **Guests:** The test version is online, behind a shared password.
- **Guests:** Shop page: menu, prices, allergens, labels, opening hours and dish search.
- **Business:** The owner and manager edit categories and dishes. Guests see changes at once.
- **Business:** All staff can mark a dish as sold out.
- **Business:** Shop details, opening hours and closed days.
- **Business:** Link and QR code to print.
- **Admin:** Adding a shop and its owner, approving, suspending, services and a new password for the owner.
- **Admin:** Search for shops, and a list of what a shop still misses.

## 2. Sign-in and accounts (2026-12-21)

- **Business:** Sign-in with a username and password. Everybody sees only their own shops.
- **Business:** An owner sees all their shops in one place.
- **Business:** The owner creates accounts for staff or a shared tablet, chooses the role and shops, sets a new password and turns an account off.
- **Business:** Activity: who signed in and what was changed on accounts.
- **Admin:** Sign-in with a code from an app, a list of all shops, and activity.

## 1. Start (2026-12-21)

- **Guests:** List of the test shops, in Bosnian and English.
