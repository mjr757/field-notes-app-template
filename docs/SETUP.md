# Put it online

This puts the app on the internet for you alone. It uses a Cloudflare account, a Supabase project and a domain name on Cloudflare. Any Postgres 17 database works in place of Supabase. Check current prices and limits before you start.

Try it on your computer first, as the README explains.

## 1. The database
1. Create a Supabase project. Turn its Data API off, because the app connects directly.
2. Run every file in `supabase/migrations/` in order, in the SQL editor or with `psql`. Don't run the files in `supabase/demo/` or `supabase/seed.sql`. Those are samples.
3. Create two logins, each with its own long password:

```sql
create role field_notes_web login password 'LONG-PASSWORD-1' in role app;
create role field_notes_share login password 'LONG-PASSWORD-2' in role portfolio_reader;
```

The first can use the app but can't change a journal entry's words. The second can only open a shared link.

## 2. Cloudflare
Sign in with `npx wrangler login`, then run these with your own database address. Query caching must stay off, or a saved change can look unsaved for up to a minute.

```sh
npx wrangler hyperdrive create field-notes --caching-disabled --connection-string "postgres://field_notes_web:LONG-PASSWORD-1@HOST:5432/postgres"
npx wrangler hyperdrive create field-notes-share --caching-disabled --connection-string "postgres://field_notes_share:LONG-PASSWORD-2@HOST:5432/postgres"
npx wrangler r2 bucket create field-notes-backups
npx wrangler r2 bucket lifecycle add field-notes-backups delete-old --expire-days 30
```

Put the two ids it prints into `wrangler.jsonc` and `wrangler.share.jsonc`, and replace the addresses in CAPITALS. Ids aren't passwords, but keep your copy of the code private anyway.

## 3. Sign-in, before anything else goes live
1. In Cloudflare Zero Trust, add a self-hosted Access application for your app's address. Allow one email: yours.
2. Save three secrets:

```sh
npx wrangler secret put TEAM_DOMAIN     # https://YOUR-TEAM.cloudflareaccess.com
npx wrangler secret put POLICY_AUD      # the application's audience tag
npx wrangler secret put ALLOWED_EMAIL   # your email
```

The app checks the sign-in itself as well. Until all three are set, it lets nobody in.

## 4. Publish
```sh
npm run deploy
```

Open your address in a private window and make sure it asks you to sign in. Then sign in, and bring in your resume on Career.

## 5. Portfolio links, if you want them
The public site is a second Worker with the weaker login. Don't put it behind Access, because strangers need to open your links.

```sh
npm run build
npx wrangler deploy -c wrangler.share.jsonc
```

Its address must match `SHARE_URL` in `wrangler.jsonc`. Deploy it again whenever you change how the portfolio looks. To skip links, leave `SHARE_URL` empty and use **Save as PDF**.

## 6. The 5am email, if you want it
Turn on Email Routing for your domain in Cloudflare and verify your own address. Set `MAIL_FROM`, `APP_URL` and `TIME_ZONE` in `wrangler.jsonc`, then deploy. To skip it, remove `send_email`.

## Backups
A copy is saved to R2 every night. **Guide, Behind the scenes** shows when the last one worked. To restore one, build a new, empty database with the migrations, then:

```sh
DATABASE_URL="postgres://..." node scripts/restore.ts BACKUP.json
```

Try this once before you need it.

## Changing the database later
Add a new numbered file to `supabase/migrations/`. Run `npm run test:sql` and `npm run test:restore`, apply it to your database, then deploy code that needs it.
