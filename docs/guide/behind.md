# Behind the scenes
## What it runs on
| Service | Job |
|---|---|
| Cloudflare | Runs the website, checks that it's you and makes the portfolio PDF on a phone |
| Supabase | Holds the database |
| Cloudflare R2 | Keeps the nightly backups |
| GitHub | Keeps the app's code, not your information |

## Privacy
- Every request is checked, including pages and images. Without your sign-in, nothing opens.
- The app can't change the words of a journal entry.
- A shared page is a frozen copy with its own separate access. It can't reach the rest of your record.

## Backups
A full copy is saved every night and kept for 30 days. The app warns you here if the last good backup is more than two days old. **Export everything** downloads the same copy to your device. It contains all your private information, so store it somewhere safe.

To restore one, run `node scripts/restore.ts` with the file, as `docs/SETUP.md` explains. It loads into a new, empty database, so nothing current is overwritten.

## Choices behind it
- It never connects to an employer's systems.
- Customers are described, never named. No part of the database has a place for a customer's name.
- Nothing is shared until you choose it, one item at a time.
