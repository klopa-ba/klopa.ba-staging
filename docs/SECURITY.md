# Accounts, permissions and personal data

## Now

- Online, the whole staging site needs one shared test password (`STAGING_PASSWORD`). Without it the site stays closed. The user name can be anything.
- Visitors can only read active shops. They cannot see businesses or which shops have the same owner.
- Tests check every table, also future ones: row-level security is on, and visitors cannot change anything.

## Accounts

| Role | Sees now | Later |
|---|---|---|
| Waiter, kitchen, driver | Own shops | Only what the work needs |
| Manager | Own shops | Menu, tables, reports of the shop |
| Owner | All own shops, accounts, activity | Reports, invoices |
| Admin | All shops, all activity | Every change is logged |
| Customer | – | Own orders and data (phase 5) |

- Only the owner makes and changes staff accounts, and only for own shops. Nobody can make another owner or Admin in the app.
- One account can work on several devices. A shared tablet gets its own account.
- An account that is turned off, or gets a new password from the owner, is signed out everywhere at once. Rights are read again on every request.
- Staff stay signed in for 30 days, Admin for 12 hours.
- Admin also needs a code from an authenticator app. Online, nothing opens before that is set up. On our own computers it can be skipped.
- After 8 tries for one username, or 60 for all, a device waits 10 minutes. The answer never says whether the username exists.
- Passwords are stored only as a hash. Nobody can read them, not even Admin.

## How the server and the database share the work

1. `src/server/access.ts` finds out who asks, on every page and every action.
2. `asMember` in `src/db` gives that person to PostgreSQL, which shows and changes only what they may.
3. Passwords and sessions are closed even for that. Only `src/server/auth.ts`, `accounts.ts`, `sign-in.ts` and `limits.ts` reach them.

## Not done yet

- **The first Admin and owners online.** Test accounts are only for our computers. Before going online we need a safe way to make the first Admin.
- **Admin lost the phone and the backup codes.** For now this needs a change directly in the database.
- **Worker PINs.** See the open decisions in the roadmap.

## Personal data

- Staging: invented names and phone numbers only.
- Before real guests: legal advice on the data protection law (Official Gazette of BiH 12/25), and a developer's review.

## Keys

They are only in the settings of Vercel, Supabase and GitHub, and in `.env.local` on your computer. Never in the code, a document or a chat. If one leaks, replace it at once.
