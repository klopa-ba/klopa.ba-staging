# Outside services

None is connected yet.

| Service | For | From phase | If it does not work |
|---|---|---|---|
| GitHub | Code and automatic checks | 0 | We continue on our computers |
| Supabase | Database, photos | 1–2 | The site shows an error |
| Vercel, free plan | Online address | 2 | The site is offline, data is safe |
| Email (Resend) | Messages. Needs our own domain | 3 | The status is still visible in the app |
| Push notifications | New order on a locked screen | 4 | Sound while the page is open |
| Google sign-in | Customers | 5 | Email code |
| Maps | Zones and addresses | 6 | No new addresses |

## Going online

1. Private repository on a **personal** GitHub account. Vercel's free plan cannot publish private projects of an organisation.
2. Supabase project in Frankfurt, only for staging.
3. Vercel project from that repository, with the settings from `.env.example`. `WEB_URL` goes into every QR code, so print cards only when the final address is known.

On the free plan only the owner of the Vercel account can publish. It is for non-commercial use: no real shops and no charging. Before the first real shop we move to the paid plan.

Free Supabase pauses after a week without use. Start it again on its website.

## MCP

MCP connects AI tools to services during development. Useful: GitHub, Supabase, Sentry. Connect Supabase only to staging, never to a database with real data.
