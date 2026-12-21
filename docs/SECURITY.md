# Accounts, permissions and personal data

## Now

- There are no accounts yet. Business and Admin show no data.
- Online, the whole staging site needs one shared test password (`STAGING_PASSWORD`). Without it the site stays closed. The user name can be anything.
- Visitors can only read active shops. They cannot see businesses or which shops have the same owner.
- Tests check every table, also future ones: row-level security is on, and visitors cannot change anything.

## Phase 1

| Role | Sees |
|---|---|
| Customer | Own orders and data |
| Waiter, kitchen, driver | Own shop, only what the work needs |
| Manager | Own shop |
| Owner | All own shops, reports, invoices, accounts |
| Admin | All shops. Every action is logged. Second check at sign-in |

A shop account can be shared on one tablet. A worker's PIN then shows who did something. The server checks the PIN.

## Personal data

- Staging: invented names and phone numbers only.
- Before real guests: legal advice on the data protection law (Official Gazette of BiH 12/25), and a developer's review.

## Keys

They are only in the settings of Vercel, Supabase and GitHub, and in `.env.local` on your computer. Never in the code, a document or a chat. If one leaks, replace it at once.
