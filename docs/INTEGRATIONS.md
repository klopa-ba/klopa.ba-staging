# Outside services

Connected: GitHub, Supabase and Vercel. The others wait for their phase.

| Service | For | From phase | If it does not work |
|---|---|---|---|
| **GitHub** | Code and automatic checks | Works | We continue on our computers |
| **Supabase**, Frankfurt, free plan | Database, with the photos in it | Works | The site shows an error. A free project pauses after a week without use: open it on supabase.com and start it again |
| **Vercel**, free plan | Online address. Every push to `main` publishes | Works | The site is offline, data is safe |
| Email (Resend) | The sign-in code of customers, and messages. Needs our own domain | Before real customers | Now the code is shown on the screen, and the status is visible in the app |
| Push notifications | New order on a locked screen | 4 | Sound while the page is open |
| Google sign-in | Customers. Free. Needs the key from [GOING-ONLINE.md](GOING-ONLINE.md) | Built, waits for the key | New customers use the email code. Those who used Google wait |
| Maps | Zones and addresses | 6 | No new addresses |

## Going online

Step by step: [GOING-ONLINE.md](GOING-ONLINE.md).

- The GitHub project belongs to an organisation, so on Vercel's free plan it must stay public. The Vercel account belongs to one owner, and only that person can change its settings.
- The free plan is for non-commercial use: no real shops and no charging. Before the first real shop we move to the paid plan.
- Print QR cards only when the final address is known.

## MCP

MCP connects AI tools to services during development. Useful: GitHub, Supabase, Sentry. Connect Supabase only to staging, never to a database with real data.
