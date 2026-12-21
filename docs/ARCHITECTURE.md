# How the parts fit together

```
phone / tablet ─► src/proxy.ts ─► pages of one portal ─► src/server ─► PostgreSQL
                  test password    src/app/[lang]/…       rules and      checks again
                  chooses portal                          permissions    who may see what
```

One Next.js app serves three portals. The web address decides which one opens, and the language is a cookie. An unknown address always gets the marketplace, never Business or Admin.

| Part | Own computer | Online staging |
|---|---|---|
| App | `npm run dev` | Vercel, free plan |
| Database | PGlite: real PostgreSQL inside the project | Supabase, Frankfurt |
| Choice between them | No settings | `DATABASE_URL` is set |

## Decisions and reasons

| Decision | Reason |
|---|---|
| One app, not three | One thing to start, test and publish |
| PGlite on our computers | No Docker to install. The same migrations and permission rules run as online |
| Kysely and plain SQL | Not tied to Supabase |
| Permissions in the server and in PostgreSQL | One mistake in the code does not open another shop's data |
| Better Auth for sign-in | Free and in our own database. Its own web addresses stay closed |
| Photos in the database | No extra service or key, and the same permission rules. One photo takes at most about 0.5 MB, usually much less. Supabase's free plan has 500 MB, so move them to file storage before there are about 500 photos |
| Nothing special from Vercel | We can move the app later |

PGlite is one program with one connection. It cannot show problems that appear only when many people write at the same moment. Rules such as "one table, one reservation" must therefore also be tested on the online database.
