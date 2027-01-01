# Security

## Report a problem
Please don't open a public issue for a security hole. On this repository's **Security** tab, choose **Report a vulnerability**. If that button isn't there, open an issue that only asks for a private way to talk, with no details in it.

Never include real data in a report: no names, customers, deals, passwords, or links to your own copy.

This is a personal project, so there's no guaranteed reply time and no bounty. Only the latest version on `main` gets fixes.

## If you run your own copy
- Keep the app behind Cloudflare Access with one allowed email. The app checks that sign-in again itself and refuses everyone if it isn't set up.
- Never commit `.dev.vars`, a database address, a backup, or an export. Backups hold your whole record in readable text.
- Keep `LOCAL_DEV` out of Cloudflare. It's only for your own computer.
- Keep your database's public API off. The app connects to the database directly.
- Give the two Workers two different database logins, as in `docs/SETUP.md`. The public one can only open a shared link.
- Keep your copy of the code private if you've changed the samples, settings or guide to hold anything real. Deleting a file later doesn't remove it from the history.
