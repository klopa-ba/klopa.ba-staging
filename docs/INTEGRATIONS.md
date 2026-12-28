# Outside services

Connected: GitHub, Supabase and Vercel. The others wait for their phase.

| Service | For | From phase | If it does not work |
|---|---|---|---|
| **GitHub** | Code and automatic checks | Works | We continue on our computers |
| **Supabase**, Frankfurt, free plan | Database, with the photos in it | Works | The site shows an error. A free project pauses after a week without use: open it on supabase.com and start it again |
| **Vercel**, free plan | Online address. Every push to `main` publishes | Works | The site is offline, data is safe |
| Email (Resend), free plan, 100 emails a day | One receipt or refusal for each order, the answer to a reservation, codes for a forgotten password, and the newsletter, only to one shared test inbox. Everybody else needs our own domain. No sign-in codes yet | Works with the key from [GOING-ONLINE.md](GOING-ONLINE.md) | The answers are in the app anyway. For a forgotten password the owner or Admin sets a new one |
| Push notifications | New order on a locked screen | 4 | Sound while the page is open |
| Google sign-in | Customers. Free. Needs the key from [GOING-ONLINE.md](GOING-ONLINE.md) | Built, waits for the key | New customers use the email code. Those who used Google wait |
| **OpenStreetMap** | Pictures of the street map, for zones and addresses. Free, without a key | Works | The map stays grey. Orders to saved addresses still work |
| Google Maps | Only a link that opens the route for the driver | Works | The driver calls the customer |

## The map

`src/ui/LeafletMap.tsx` draws the map with Leaflet, which is part of our app. The pictures come from the servers of OpenStreetMap: the address is in one place, `TILES`. The browser of the visitor asks for them directly, so OpenStreetMap sees its IP address and the part of the map, but never a name or an order. The map loads only when somebody opens it.

Their free servers are meant for light use and give no guarantee. Before real shops, choose a provider with an agreement (several have a free start) and change `TILES`. "© OpenStreetMap" must stay visible.

We do not search for an address by its text. The customer taps the place on the map, and only that point decides the zone.

## Going online

Step by step: [GOING-ONLINE.md](GOING-ONLINE.md).

- The GitHub project belongs to an organisation, so on Vercel's free plan it must stay public. The Vercel account belongs to one owner, and only that person can change its settings.
- The free plan is for non-commercial use: no real shops and no charging. Before the first real shop we move to the paid plan.
- Print QR cards only when the final address is known.

## MCP

MCP connects AI tools to services during development. Useful: GitHub, Supabase, Sentry. Connect Supabase only to staging, never to a database with real data.
