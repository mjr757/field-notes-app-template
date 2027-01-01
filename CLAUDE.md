# Field Notes

One personal app that brings its owner's career to life. The career record is the center. Daily notes feed it, and the portfolio, resume and promotion case are built from it.

If this copy hasn't been set up yet, offer the `/setup` interview (`docs/SETUP_INTERVIEW.md`) before changing how it looks or what it tracks. It starts with the owner's design guide and ideas. The look in this copy is a plain start, not a theme to keep.

## Commands
- `npm run db:demo` rebuilds the local sample database. `npm run dev` builds and serves the app at http://localhost:5173.
- `npm test`, `npm run test:sql`, `npm run test:restore`, and the browser tests (the README says how). `npm run build` type-checks.
- Local Postgres is expected on port 5432. Set `LOCAL_PGPORT` for another.

## Product rules
1. **One app.** One navigation, one visual language, one database. Shared pages are views of the same app.
2. **Everything connects.** Any deal, win, person or journal entry can be opened from anywhere and shows what it's linked to.
3. **The career record is home.** A role holds bullets in the owner's own words and order (`accomplishment` in the database). Starred bullets get a marker on the timeline. Stars and the portfolio are separate choices.
4. Logging takes under 5 minutes a day. Push back on anything that adds data entry without a clear payoff.
5. Show counts ("3 of 4") beside any percentage.
6. Every screen has a page in `docs/guide/`, and every change adds a line to `src/changes/log.ts`. Neither ever holds personal information.

## Data rules
1. **Customers are described, never named.** No table, field, label or sample may ask for or hold a company's name as a customer. `looksNamed` in `src/deals/logic.ts` refuses obvious ones, in the app and the Worker.
2. Never commit real data, including in tests, samples, pictures and logs. Everything in this repository is invented.
3. Shared pages show a stored copy, opened by a secret link. They never query private tables. Nothing is shareable by default.
4. Never edit a journal entry's original text. Removing an entry hides it. Only the owner can delete one for good, and only after removing it.
5. Schema changes are new migration files. Run `npm run test:sql` and `npm run test:restore` after each one.

## Design
- **Follow `docs/DESIGN_GUIDE.md`.** If it says "not filled in," ask for the owner's design guide, pictures and ideas before any visual work, and write the answers there.
- Colors and type are at the top of `src/app.css`, and of `src/portfolio/portfolio.css` for the shared page. Don't add to them without asking.
- Every page starts with `PageHead` (`src/shell/Head.tsx`), and nothing in it moves from page to page.
- Check every screen at 400 and 1360 pixels wide. Show the owner pictures before you publish a visual change.
