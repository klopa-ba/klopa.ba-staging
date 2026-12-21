# Outside services

None is connected yet.

| Service | For | From phase | If it does not work |
|---|---|---|---|
| GitHub | Code and automatic checks | 0 | We continue on our computers |
| Supabase | Database, with the photos in it | 1–2 | The site shows an error |
| Vercel, free plan | Online address | 2 | The site is offline, data is safe |
| Email (Resend) | Messages. Needs our own domain | 3 | The status is still visible in the app |
| Push notifications | New order on a locked screen | 4 | Sound while the page is open |
| Google sign-in | Customers | 5 | Email code |
| Maps | Zones and addresses | 6 | No new addresses |

## Going online

Step by step: [GOING-ONLINE.md](GOING-ONLINE.md).

- The GitHub project belongs to an organisation, so on Vercel's free plan it must stay public. The Vercel account belongs to one owner, and only that person can change its settings.
- The free plan is for non-commercial use: no real shops and no charging. Before the first real shop we move to the paid plan.
- Print QR cards only when the final address is known.

## MCP

MCP connects AI tools to services during development. Useful: GitHub, Supabase, Sentry. Connect Supabase only to staging, never to a database with real data.
