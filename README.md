# Field Notes

A private record of your career that builds your portfolio, resume and promotion case.

You write a few lines about your day. The good parts become career bullets, in your own words. Deals add up by themselves. When someone asks what you've done, the answer is already written down.

![The Career page, with invented sample data](docs/pictures/career.png)

## What it does
| Page | What it's for |
|---|---|
| **Career** | Your roles on a timeline, with your bullets and highlights |
| **Journal** | A few lines a day, which can become bullets |
| **People** | Who you've worked with, and where |
| **Deals** and **Dashboard** | Your deals by stage, win rates, quota and what your wins have in common |
| **Portfolio** | A page you can send as a PDF or a private link that expires |
| **Resume** | Built from the same bullets |
| **Promotion** | What the next role takes, and your evidence for it |
| **Guide** | How every page works, what's stored, and how each number is counted |

![The Dashboard, with invented sample data](docs/pictures/dashboard.png)

## Who it's for
It was made for someone in sales, so it starts with deals, quotas and win rates. It can be adapted to almost any job, because the career record, journal, people, portfolio, resume and promotion pages work the same for everyone. Only **Deals** and **Dashboard** are about sales, and you can change what they track or leave them out.

| If you work in | Deals could become |
|---|---|
| **Customer success** | Renewals, expansions, rollouts or accounts you turned around |
| **Support or operations** | Big cases, fixes or process changes |
| **Product, engineering or design** | Projects and launches |
| **Marketing** | Campaigns |
| **Teaching, research or nonprofit work** | Programs, studies or grants |

The setup interview below asks what you do and helps you make the change, along with your own name and look.

## Customers are described, never named
You describe each customer, such as "Regional bank" or "The grocery chain." There is no field for a company's name anywhere in the app or its database. If you type something that reads like a legal company name, the app asks for a description instead. If you bring in a spreadsheet, its names stay on your screen and only your descriptions are saved.

That check can't catch every name, and it doesn't read your journal or bullets. The habit is yours to keep.

## Make it yours
Open this folder in [Claude Code](https://claude.com/claude-code) and type `/setup`. It starts with design: whether you have a design guide, brand guide, pictures or sketches, what you like and dislike, and what the app should feel like. Then it asks about your work, what you want to track and your privacy, and makes the changes with you.

The look you see here is a plain starting point, on purpose. Bring your own. Your answers go in [docs/DESIGN_GUIDE.md](docs/DESIGN_GUIDE.md), and every screen follows it.

To do it by hand, answer the questions in [docs/SETUP_INTERVIEW.md](docs/SETUP_INTERVIEW.md). Each one says which file to change.

## Try it on your computer
You need [Node.js](https://nodejs.org) 22.18 or newer and [PostgreSQL](https://www.postgresql.org) 17 running on your computer, with a `postgres` user that can sign in locally.

```sh
npm install
cp .dev.vars.example .dev.vars
npm run db:demo     # builds a local database with an invented person in it
npm run dev         # then open http://localhost:5173
```

If your database uses another port, set `LOCAL_PGPORT` and change `localConnectionString` in `wrangler.jsonc` and `wrangler.share.jsonc`. `npm run db:demo` deletes and rebuilds the local database called `field_notes`, so don't keep anything real in it.

To put it online for yourself, follow [docs/SETUP.md](docs/SETUP.md).

## Tests
```sh
npm test            # rules and math
npm run test:sql    # the database, including who can read what
```

The browser tests need two servers and a sample built for a fixed day:

```sh
SAMPLE_TODAY=2026-12-22 npm run db:demo
npm run dev         # in one terminal
npm run dev:share   # in another
npm run test:e2e    # in a third
npm run test:restore
```

They use [Playwright](https://playwright.dev), which isn't installed with the app: `npm install --no-save playwright && npx playwright install chromium`.

## Built with
React, TypeScript, Vite, Hono, Cloudflare Workers and Postgres. The font is Inter, under the SIL Open Font License. Much of the code was written with Claude.

## License and disclaimer
[MIT](LICENSE). It's free to use, change and share, and it comes with no warranty. Please read the [disclaimer](DISCLAIMER.md) before you put anything about your work in it. To help, see [CONTRIBUTING.md](CONTRIBUTING.md). For a security problem, see [SECURITY.md](SECURITY.md).
