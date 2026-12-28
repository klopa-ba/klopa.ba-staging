# Accounts, permissions and personal data

## Now

- Online, the whole staging site needs one shared test password (`STAGING_PASSWORD`). Without it the site stays closed. The user name can be anything. With the word `open` there is no shared password: everybody with the address sees the guest site and the sign-in pages. Accounts, permissions and the second check of Admin stay the same, and search engines are asked not to show the site.
- Visitors can only read active shops, with their menu, photos and hours. They cannot read a draft of a menu or the history of prices. They cannot see businesses or which shops have the same owner.
- Guests reserve with a name and phone number. They see free times and tables, never who reserved. Only the device with the secret link sees and changes a reservation. One visitor can send 20 in 10 minutes, and one number has one reservation a day in a shop.
- Tests check every table, also future ones: row-level security is on, and visitors cannot change anything.

## Accounts

| Role | Sees now | Later |
|---|---|---|
| Waiter | Own shops. Can mark a dish sold out and work with reservations | Only what the work needs |
| Kitchen | Own shops. Can mark a dish sold out. No reservations or guests | Only what the work needs |
| Driver | Own shops. Can mark a dish sold out. Only deliveries that are ready, on the way or just finished, with name, phone and address. No reservations, no other orders and no dishes of an order | – |
| Manager | Own shops. Can change the menu, photos, details and hours | Tables, reports of the shop |
| Owner | All own shops, accounts, activity. Can change the same as a manager. Only the owner sees what the shop pays and its sent invoices, and a shared invoice only the owner of that company, and can ask for a change | Reports |
| Admin | All shops, all activity. Can make shops and owners, and change status, services, prices and invoices. Not even Admin can change a sent invoice | – |
| Customer | Only the own orders, addresses, favourites, notifications and profile. No rights in PostgreSQL: the server works for them and filters by their id | – |

- Only the owner makes and changes staff accounts, and only for own shops. Only Admin makes owners, together with a new shop. Admin can give every owner and staff member a new password and turn the account off, on the page **Nalozi**. The owner sees it in the activity.
- An Admin can add another Admin, give them a new password and turn them off. Each time the own password is asked again, and it is written in the activity. Nobody can turn off the own Admin account, so one always stays.
- Everybody can send the form for a new shop. It creates no account and no shop. One visitor can send 10 in 10 minutes, all together 60, and at most 200 can wait. A hidden field stops simple spam programs.
- One account can work on several devices. A shared tablet gets its own account.
- An account that is turned off, or gets a new password from the owner, is signed out everywhere at once. Rights are read again on every request.
- Customers sign in with an email and a code of 6 digits. It is valid for 10 minutes and 5 tries, works once, and is saved only as a hash. Accounts of staff and Admin cannot be opened with a code. **On the test site the code is shown on the screen**, so it does not prove who owns the email. This must end before real customers (`CODE_ON_SCREEN`). Until then a password or Google protects an account. No email is sent for it, also not to the shared test inbox. When the setting is off, the code goes only by email and never to the screen. At most 15 codes (for passwords and emails) and 15 answers go out in 10 minutes, and at most 60 newsletters in 24 hours. The log never shows the address, the text or the key.
- Customers can also sign in with Google (`src/server/google.ts`). Google must confirm the email. The sign-in works once and only in the browser that started it, and returns only to our own pages. Accounts of staff and Admin, and accounts that are turned off, are refused.
- The email that a guest writes in a reservation is only for the answer. PostgreSQL does not let the shop read it, and it is deleted 30 days after the visit, when the next reservation is made (`src/server/guest-mail.ts`).
- **An account that has used Google cannot be opened with the code** while codes are on the screen. The first Google sign-in ends all other sessions of that account, because somebody else may have opened it with a code before. What was saved in the profile until then stays.
- With Google, real names and emails come into the database. We save no picture and no Google tokens.
- The link for Google reviews must lead to a real Google address (`googleLink` in `src/core/reviews.ts`), so a shop cannot send guests to another site.
- Private messages of guests are protected by PostgreSQL: only the owner of the shop can read them, not Admin.
- One phone number belongs to one customer. We cannot check the number without SMS.
- Staff and customers stay signed in for 30 days, Admin for 12 hours.
- Admin also needs a code from an authenticator app. Online, nothing opens before that is set up. On our own computers it can be skipped.
- After 8 tries for one username, or 60 for all, a device waits 10 minutes. The answer never says whether the username exists.
- **Forgotten password of owners and staff** (`src/server/password.ts`): they first confirm an email on **Moja lozinka**, with their own password and a code. On the sign-in page the answer is always the same, so nobody finds out which usernames exist. A new password signs out every device and appears in the activity. The owner and Admin cannot read the email. When the owner or Admin sets a new password, the email is forgotten, because the account may now belong to somebody else. An Admin has no such way in, because an Admin reaches every shop.
- **Customers may choose a password.** Then the code on the screen no longer opens the account. The first password signs out the other devices. The first Google sign-in deletes the password, because somebody else may have chosen it before.
- A code for a new password or for confirming an email goes only by email, never to the screen. It works once, for 10 minutes and 5 tries, and is saved only as a hash. One account can ask 4 times in 10 minutes.
- **The newsletter goes only to customers who agreed to it** (`customers.news_at`, with the time). It is never chosen in advance and is not the same as offers of shops inside the app. The consent is read again right before each email. Every email has a link with a secret key that stops it without signing in, and the button "Unsubscribe" of the mail program works too. Opening the link stops nothing by itself, because some mail programs open links on their own. Only Admin writes and sends, and sees numbers, never who gets it (`src/server/newsletter.ts`).
- Passwords are stored only as a hash. Nobody can read them, not even Admin.

## First accounts online

- The first Admin comes from two settings in Vercel, only while there is no Admin. Delete the password there after the first sign-in.
- **Admin forgot the password or lost the phone and the codes:** another Admin sets a new password under **Nalozi**. This also disconnects the old app. When there is no other Admin, set `RESET_ADMIN_PASSWORD` in Vercel, see [GOING-ONLINE.md](GOING-ONLINE.md). It appears in the activity.
- The staff of the test shops get a random password that nobody knows. Admin sets one under **Nalozi**. Owners can also set it for their staff.
- The test password from the public code opens nothing online.

## How the server and the database share the work

1. `src/server/access.ts` finds out who asks, on every page and every action.
2. `asMember` in `src/db` gives that person to PostgreSQL, which shows and changes only what they may.
3. Passwords and sessions are closed even for that. Only `src/server/auth.ts`, `account-kind.ts`, `accounts.ts`, `sign-in.ts`, `password.ts` and `limits.ts` reach them. `applications.ts`, `guest-bookings.ts` and `guest-orders.ts` also work with all rights, for people without an account, and `customer.ts`, `newsletter.ts`, `customer-orders.ts`, `customer-news.ts` and the addresses in `delivery.ts` for customers.

## Not done yet

- **Emails to everybody.** They need our own domain. Until then, the sign-in code is on the screen and only good for invented data.
- **Deleting an own customer account.** Needed before real customers.
- **The certificate of the online database.** The connection is encrypted, but we do not check yet that Supabase is on the other side. Needed before real guests.
- **Worker PINs.** They can wait, as the owners decided. Until then the activity of a shared tablet shows only the account, not the person.
- **Some changes are not in the activity:** categories, sold out and closed days.

## Personal data

- Staging: invented names and phone numbers only.
- Reservations contain a name and phone number. The owner, manager and waiters of that shop and Admin see them. The activity says only the time, never the name. They are not deleted automatically yet: decide how long to keep them before real guests.
- Pickup orders contain a name and phone number. Everybody who works with orders in that shop and Admin see them. Only Admin sees the list of customers. Nobody but the customer sees the profile picture and favourites.
- Loyalty cards contain a name and phone number. Staff of the shop see the number only shortened. Phone numbers are not checked, so a printed card goes to whoever opens a profile with the same number. The code for the waiter changes every minute, so a screenshot is not enough.
- **Addresses** are the most private data here. Saved ones are seen only by the customer. The shop and its drivers see the address of an order, drivers only until one day after the payment, or at most 15 days when it is not paid. Admin sees it in the order, but in the list of customers only the town. On staging use invented addresses. They are not deleted automatically yet: decide before real guests.
- The pictures of the map come from OpenStreetMap, which sees the IP address of the visitor and the part of the map. This belongs in the privacy text.
- A guest at a table gives no name and no phone number. The device gets a cookie with the code of the table, the time and a random secret, for at most 12 hours. The database keeps only a hash of the secret. A new code of the table ends every visit that began with the old one. **Whoever has the code can order**, also from home, so staff accept every order first, and the shop can make a new code.
- Requests of new shops contain a name and phone number. Only Admin sees them, and can delete the personal data after deciding. Date, town and decision stay, and the activity still says the name of a declined shop.
- A shop sees that "Klopa" answered its request, not which Admin. Workers without the right to ask do not see requests or reasons.
- Before real guests: legal advice on the data protection law (Official Gazette of BiH 12/25), and a developer's review.

- Photos are drawn again on the phone before sending. This removes the place where they were taken. The server refuses a photo that still has such data, and any file that is not a JPEG.
- Use only photos that are ours or that the shop allows. The staging site is a test, but copyright still applies.

## Keys

They are only in the settings of Vercel, Supabase and GitHub, and in `.env.local` on your computer. Never in the code, a document or a chat. If one leaks, replace it at once.
