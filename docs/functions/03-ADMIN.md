# Admin portal: list of functions

[How to read this list](README.md)

## Overview and orders

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-HOME-1 | Overview | 7 or 30 days: value of orders, Klopa's income, completed orders, shops, customers, to-do list, by town and type, best shops. | 2 | `Pages.admin.home` `Actions.adminDays` |
| A-HOME-2 | All orders | Search and filters over all shops, with more results on request. | 4 | `Pages.admin.orders` `Changes.adminOrders` `Inputs.adminOrders` `Actions.adminOrdersClear` `Actions.adminOrdersPage` |
| A-HOME-3 | Notifications | Shops, guests and messages of the last 14 days. | 2 | `Pages.admin.notifications` |

## Shops

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-SHOPS-1 | List of shops | Search and filters: service, listed or direct link, town, package, status, needs attention. | 2 | `Pages.admin.venues` `Changes.adminVenues` `Inputs.adminVenues` `Actions.venuesOnly` |
| A-SHOPS-2 | Add a shop | By Admin, without the registration form. | 2 | `Actions.venueAdd` `Forms.venueNew` |
| A-SHOPS-3 | Approve, reject, suspend, activate | A suspended shop is not visible to guests. | 2 | `Actions.venueStatus` `Actions.venueStatusYes` |
| A-SHOPS-4 | One shop | Bill, last activity, monthly use of each service, and which setup steps are missing. | 2 | `Pages.admin.venue` `Actions.venueManage` `Actions.useMonth` |
| A-SHOPS-5 | Edit the shop's own pages | Menu, hours, tables, reservations, zones and other business pages, inside Admin. | 2 | `Pages.admin.venue` |
| A-SHOPS-6 | Open as the shop | Shows the business portal of that shop. In staging every such visit must be logged. | 2 | `Actions.openAsBusiness` |
| A-SHOPS-7 | Company data | Contact, company, ID number, VAT number, email. | 2 | `Forms.venueData` |

## Services of a shop

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-SETUP-1 | Publish services | Services, staff screens, marketplace or direct link, package or own price. The owner's agreement must be ticked. Refused if something needed is missing, such as tables or zones, or if somebody changed it meanwhile. | 2 | `Actions.setupPreset` `Changes.setupChoice` `Forms.serviceSetup` |
| A-SETUP-2 | Close a shop's request | Without publishing. | 2 | `Actions.dismissSetup` |
| A-SETUP-3 | History of services | What was changed and when, with the old and new price. | 2 | `Pages.admin.venue` |

## Package and price of a shop

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-PACKAGE-1 | Change package and extra services | Days are counted for the invoice. | 7 | `Changes.subForm` `Forms.sub` |
| A-PACKAGE-2 | Free until a date | For one shop. | 7 | `Forms.freeUntil` |
| A-PACKAGE-3 | Agreed prices | Own prices for one shop. | 7 | `Actions.subPrices` `Forms.subPrices` |
| A-PACKAGE-4 | Answer a request | Approve or reject a package, a service or a module. | 7 | `Actions.askAnswer` |
| A-PACKAGE-5 | Switch functions on or off | Only paid ones. Tables cannot be switched off while a table has open orders. Reservations already made stay valid. | 7 | `Changes.module` `Actions.moduleOn` |

## Notes about a shop

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-CRM-1 | Notes | Call, email, visit or note, inside the history of the shop. | 2 | `Actions.crmAll` `Forms.crmNote` `Actions.crmNoteOff` `Actions.crmNoteOffYes` |
| A-CRM-2 | Reminder | Date and text. | 2 | `Forms.crmRemind` `Actions.crmRemindOff` |

## Invoices and price list

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-INVOICES-1 | Invoices of a month | The running month shows the expected amount. Finished months show invoices and their status. | 7 | `Pages.admin.invoices` `Changes.billMonth` |
| A-INVOICES-2 | Prepare and send | Drafts for all shops, then one or all are sent. Sending gives the number, date and due date, and freezes the content. In the demo nothing is emailed. | 7 | `Actions.invoicesPrepare` `Actions.invoicesSend` `Actions.invoicesSendYes` `Actions.invoiceSend` |
| A-INVOICES-3 | Change a draft | Add a line or discount, remove a line, delete the draft. The total cannot be below zero. | 7 | `Pages.admin.invoice` `Forms.invoiceLine` `Actions.invoiceLineOff` `Actions.invoiceDelete` `Actions.invoiceDeleteYes` |
| A-INVOICES-4 | Paid or not paid | Marked by hand. Late invoices are shown as overdue. | 7 | `Actions.invoicePay` `Actions.invoiceUnpay` |
| A-INVOICES-5 | Export and print | CSV of the month, print one invoice. | 7 | `Actions.invoicesCsv` `Actions.invoicePrint` |
| A-INVOICES-6 | Price list | Packages, price of each service, free months for new shops (0–24). | 7 | `Pages.admin.plans` `Forms.packages` |

## Customers and complaints

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-CUSTOMERS-1 | Customers | Search, risky and blocked customers, orders, cancellations, did not come. | 3 | `Pages.admin.customers` `Inputs.adminCustomers` `Actions.customersOnly` |
| A-CUSTOMERS-2 | Block or unblock | In all shops. The system only marks a customer as risky, from 3 orders with "did not come". Missed reservations are not counted. Admin decides. | 3 | `Actions.customerAsk` `Actions.customerBlock` |
| A-CUSTOMERS-3 | Complaints | Open, in progress, resolved. "Resolved" needs an answer, and the customer sees it. | 8 | `Pages.admin.complaints` `Actions.complaintFilter` `Actions.complaintManage` `Forms.complaintManage` |

## Marketing

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-MARKETING-1 | Overview | 7, 30 or 90 days: income, views, clicks, orders, ending campaigns, free places, shops without promotion. CSV. | 8 | `Pages.admin.marketing` `Actions.mktDays` `Actions.mktCsv` |
| A-MARKETING-2 | Requests | Approve, approve with changes, or reject with a reason. | 8 | `Actions.adAnswer` `Actions.adReject` `Forms.adReject` |
| A-MARKETING-3 | Positions | Who has which place in a town, by day. Change places. | 8 | `Actions.mktTown` `Changes.mktDay` `Actions.posMove` |
| A-MARKETING-4 | Order of rows on the home page | For each town, or the same for all. Which town a new visitor sees first. | 8 | `Actions.rowMove` `Actions.rowAll` `Changes.guestTown` |
| A-MARKETING-5 | Campaigns | Search, views, new, change, pause (the end moves), resume, stop. Length 1 to 365 days. | 8 | `Inputs.mktQ` `Changes.mktPick` `Actions.mktView` `Actions.campOpen` `Changes.campCity` `Changes.campPrice` `Inputs.campDays` `Forms.campaign` `Actions.campPause` `Actions.campResume` `Actions.adStop` `Actions.adStopYes` |
| A-MARKETING-6 | Klopa's own banners | Add, change, hide, delete. | 8 | `Changes.bannerActive` `Actions.bannerOpen` `Forms.banner` `Actions.bannerDelete` `Actions.bannerDeleteYes` |
| A-MARKETING-7 | Messages of shops | Search, hide a message, change the balance or give messages. | 8 | `Inputs.mktMsgQ` `Actions.msgHide` `Actions.balanceOpen` `Forms.messageBalance` |
| A-MARKETING-8 | Protection against abuse | Forbidden words (up to 50). Stopped attempts to write contacts, links or false old prices: warn, ignore, or stop the shop's advertising. | 8 | `Forms.guardWords` `Actions.abuseAnswer` `Actions.abuseStop` `Actions.adsAllow` |
| A-MARKETING-9 | Marketing prices | Places for sale, number of places, lengths, prices by town, message prices, alerts for favourites. | 8 | `Forms.adSettings` |

## Categories, towns and filters

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-CATALOG-1 | Lists | Towns, business types, foods and drinks, cuisines. Add, change, order, drawing, suggested foods, hide. | 2 | `Pages.admin.catalog` `Actions.catalogOpen` `Changes.catalogArt` `Changes.catAll` `Forms.catalog` `Changes.catActive` `Actions.catMove` |
| A-CATALOG-2 | Delete | A town or type in use cannot be deleted. | 2 | `Actions.catalogDelete` `Actions.catalogDeleteYes` |
| A-CATALOG-3 | Filters | Switch filters of the home page on or off. | 2 | `Changes.filterActive` |

## Settings

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| A-SETTINGS-1 | Platform rules | Longest delivery distance (8 km), waiting limit for new shops (20 minutes), risky customer from (3). | 2 | `Pages.admin.settings` `Forms.platform` |
| A-SETTINGS-2 | Klopa's company | Printed on invoices. Days to pay, 1 to 90 (15). | 7 | `Forms.company` |
| A-SETTINGS-3 | VAT 17% | Off by default. | 7 | `Changes.vatToggle` |
| A-SETTINGS-4 | Switches | Approval of new shops, English language, demo clock. | 2 | `Changes.platformToggle` |
