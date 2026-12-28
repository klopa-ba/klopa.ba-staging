# Going online

Do this once, in this order. After that, every push to GitHub updates the site and its tables by itself.

Keep all passwords in a password manager. Never put them in the code, a document or a chat. This project is public.

## 1. Supabase: the database

1. Create a free project `klopa-staging` in the region **Frankfurt (eu-central-1)**.
2. Use a database password with **letters and numbers only**, at least 20 characters. Other characters can break the address.
3. Click **Connect** at the top, choose **Direct** (Connection string), and there **Transaction pooler**. Copy the address. It has `pooler.supabase.com:6543` in it.
4. In your password manager, replace `[YOUR-PASSWORD]` in that address with the password, also without the brackets.

## 2. Vercel: the first settings

Import `klopa.ba-staging` from GitHub and name the project `klopa-staging`. Before you press Deploy, open **Environment Variables**. Add these, only for **Production**:

| Name | Value |
|---|---|
| `DATABASE_URL` | The address from step 1 |
| `STAGING_PASSWORD` | A password that you give to everybody who tests, at least 10 characters. Or the word `open`: then everybody with the address sees the guest site. Do not delete this setting, because without it the site does not build |
| `AUTH_SECRET` | A long random text, see below |
| `FIRST_ADMIN_USERNAME` | Your Admin name, such as `ana.admin`. Small letters |
| `FIRST_ADMIN_PASSWORD` | Your Admin password. At least 10 characters |

Make the text for `AUTH_SECRET` in a terminal:

```
node -e "console.log(crypto.randomBytes(32).toString('hex'))"
```

Do not change it later. Otherwise everybody is signed out, and Admin's codes stop working.

Press **Deploy**. If a setting is wrong, the log says which one. Nothing is changed then.

## 3. Vercel: three addresses

1. In the project open **Settings → Domains**. Note the address of the project. This is the guest site.
2. Add two more addresses, such as `klopa-staging-business.vercel.app` and `klopa-staging-admin.vercel.app`. If a name is taken, choose another one.
3. In **Settings → Environment Variables** add, for Production:

| Name | Value, with your real addresses |
|---|---|
| `WEB_URL` | `https://klopa-staging.vercel.app` |
| `BUSINESS_HOSTS` | `klopa-staging-business.vercel.app` |
| `ADMIN_HOSTS` | `klopa-staging-admin.vercel.app` |

`WEB_URL` has `https://`, the other two do not.

4. Open **Deployments**, click the three dots at the newest one and choose **Redeploy**. New settings work only after that.

If Vercel does not accept a second `vercel.app` address, stop and ask. The other way is three Vercel projects from the same code.

## 4. The first Admin

1. Open the Admin address. The browser asks for a user name and password: write anything as the name, and `STAGING_PASSWORD` as the password. With `open` it does not ask.
2. Sign in as Admin and connect an authenticator app. **Save the backup codes.** You need them if you lose the phone.
3. Delete `FIRST_ADMIN_PASSWORD` in Vercel.

### If Admin cannot sign in

This also helps when the phone is lost. If there is another Admin, they set a new password under **Nalozi**, and these steps are not needed.

1. In Vercel add `RESET_ADMIN_PASSWORD` for Production, with a new password of at least 10 characters. Check `FIRST_ADMIN_USERNAME` too: the Admin gets that username. With several Admins it must be the username of the one who needs the new password.
2. **Deployments → three dots → Redeploy**, on the top line of the list. The log says that the new password is set.
3. Sign in with the username from `FIRST_ADMIN_USERNAME` and the new password, and connect the app again.
4. Delete `RESET_ADMIN_PASSWORD` in Vercel. Each value works only once.

## 5. Owners and staff

The 6 test shops and 10 staff accounts are there, but nobody knows their passwords.

1. In the Admin portal open **Nalozi**, choose the person and set a password. Tell it by phone or in person.
2. The owner signs in at the Business address and adds or changes the staff in **Nalozi**.

## 6. One more Admin

In the Admin portal open **Nalozi**, then **Novi Admin**. The new Admin connects an own authenticator app at the first sign-in and saves the backup codes. Do not share one Admin account.

## 7. "Continue with Google" for customers

Not required. Without these settings the button is hidden and customers use the email code.

1. On [console.cloud.google.com](https://console.cloud.google.com) make a project and open **Google Auth Platform**. Audience: **External**. Leave it in **Testing**, and add the Google addresses of everybody who may try it under **Test users** (at most 100).
2. Under **Clients** create a client of the type **Web application**. Leave "Authorized JavaScript origins" empty. Under **Authorized redirect URIs** add exactly:
   - `https://klopa-ba-staging.vercel.app/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
3. In Vercel add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Production. The secret goes nowhere else.
4. **Redeploy**. The log says whether Google is on, and which address it uses. That address must be in the list from step 2.

On your own computer the same two settings go into `.env.local`. To switch Google off, delete both in Vercel and redeploy. Customers who used Google then cannot sign in until it is on again, because the code on the screen would not be safe for them.

If Google says `redirect_uri_mismatch`, the address in step 2 is not the same as in the log. If it says that access is blocked, the person is not in the list of test users.

## 8. Emails to the shared test inbox

Not required. Without these settings no email is sent. Guests get one email when an order is accepted (the receipt) or refused, and the answer to a reservation. Codes for a forgotten password also come by email. Sign-in codes stay on the screen.

1. Make one Gmail address for testing that both owners can open. Use it for nothing else.
2. On [resend.com](https://resend.com) create an account **with that Gmail address**. Without our own domain, Resend sends only to the address of the account.
3. In Resend open **API Keys**, then **Create API Key**. Permission: **Sending access**. Copy the key at once, it is shown only one time.
4. In Vercel add `RESEND_API_KEY` (the key) and `EMAIL_TEST_INBOX` (the Gmail address) for Production. Never write either of them into the code, the documents or a chat.
5. **Redeploy**. The log says "Emails are on".
6. On the guest website sign in with the Gmail address, best with **Google** (part 7), and order for pickup. Accept the order in the Business portal. The receipt arrives in the inbox. Look in the spam folder too.

One inbox can be many test guests: `name+ana@gmail.com` and `name+edin@gmail.com` are two profiles, and their emails arrive in the same inbox. The free plan has 100 emails a day. On your own computer the same two settings go into `.env.local`. To switch emails off, delete both in Vercel and redeploy.

If no email arrives, the log of Vercel shows the answer of Resend: 401 is a wrong key, 403 is an inbox that is not the address of the Resend account, 429 is too many emails.

## Check

- A guest page opens on a phone with mobile data, after the test password.
- The Business address shows the sign-in, and the guest address with `/admin` shows "This page does not exist".
- A QR code opens the right shop.

## Later

- A new migration runs during the next Deploy. If it fails, the old site stays.
- A preview of another branch never changes this database. It has no settings, so it stays closed.
- Supabase pauses a free project after a week without use. Start it again on its website.
