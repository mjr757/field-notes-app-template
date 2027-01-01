# Setup interview

These questions turn this copy into your app. Answer them before you change anything. In Claude Code, type `/setup` and it will ask them for you, a few at a time, then make the changes. By hand, each table says where an answer goes.

**Design comes first.** What you see now is a plain starting look, on purpose. It's there so the app works on day one, and it isn't meant to be kept. Your version should look like yours.

After the design questions, skip anything you don't care about.

**Keep private answers out of the code.** Your name, employers, customers and results belong in the app's database, which only you can open. The code only needs your choices.

## 1. Your design
Write the answers in [`DESIGN_GUIDE.md`](DESIGN_GUIDE.md). Everything after this follows it, and so does every later change.

**What you already have**
| Question | Where the answer goes |
|---|---|
| Do you have a design guide, a brand guide or a style you already use? Share the file or a link. | **Sources** in the design guide. It wins over every answer below |
| Do you have pictures, sketches, a mood board or screenshots to work from? | **Sources** |
| Which apps, sites, books, rooms or objects do you like the look of? What do you like about each one? | **Ideas**. Borrow the feeling, never someone else's artwork, logo or layout |
| What do you dislike? | **Never do this** |

**What it should be**
| Question | Where the answer goes |
|---|---|
| What should your app be called? | `APP_NAME` in `src/brand.ts`, `index.html`, `public/manifest.webmanifest`, `name` in `package.json`, and the docs |
| What is the idea behind it? Name a place, an object, a time or a hobby that means something to you. | **The idea**, which steers everything below |
| Which three words should someone use to describe it? | **The idea** |
| Light, dark or both? Which color is for buttons, and which marks something important? | **Colors**, then the list at the top of `src/app.css`. The shared page has its own at the top of `src/portfolio/portfolio.css` |
| Which fonts? One for headings and one for reading is plenty. | **Type**, then `src/main.tsx`, `--head` and `--body` in both CSS files, and the fonts packed by `scripts/pack-site.ts` |
| Roomy or compact? Square corners or round? | **Shape and space** |
| What picture should your career be? It's a plain timeline now. Think of something that only makes sense for you. | **The career picture**, then `src/career/Timeline.tsx` and `timeline.css` |
| What should mark a highlight on it? It's a dot now. | The same files, and the word "marker" on the Career page and in the guide |
| What should the pages be called? "Journal" could be "Log," and "Promotion" could be "Next step." | The list at the top of `src/shell/Nav.tsx`, and each page's title |
| What should the icon be? | `public/icon.svg`, then the PNG files beside it |
| Do you need larger text, strong contrast or less motion? | **Easy to read** |

Look at two or three different directions as pictures before you build one. Colors, fonts and words are quick to change. The career picture is the biggest job, so it can come later.

## 2. You and your goal
| Question | Where the answer goes |
|---|---|
| What do you want this to help with most: a promotion, a job search, reviews, or just remembering your work? | Decides which pages to keep and what to fill in first |
| What kind of work do you do, and what does a good week look like? | Shapes the questions below |
| What role are you aiming for next? | In the app: **Edit profile** on Career |
| Do you have a resume to start from? | In the app: **Bring in your resume** on Career |

## 3. What you track
| Question | Where the answer goes |
|---|---|
| Do you have deals, or something like them: renewals and expansions in customer success, projects, cases, campaigns, grants, launches? | If not, take **Deals** and **Dashboard** out of `src/shell/Nav.tsx`. Their code can stay |
| What do you call one? | The words in `src/deals/` and `docs/guide/deals.md` |
| What steps does one go through, in order? Which step means it's finished? | `STAGES` in `src/deals/logic.ts`, and a new migration that updates `private.stage` |
| What types are there? | `TYPES` in `src/deals/logic.ts`, and a new migration that updates `private.deal_type` |
| Why do they usually fall through? | `REASONS` in `src/deals/logic.ts` |
| How do you measure one: money, hours, people helped, something else? | `usd` and `full` in `src/deals/logic.ts`, and `src/deals/Money.tsx` |
| Do you have a yearly target? Do longer contracts count for more? | In the app: **Quota and uplift** on the Dashboard |
| From what date do you have a complete list, losses included? | `RATES_FROM` in `src/brand.ts`, and the same date in `private.v_kpis` through a new migration. Win rates start there, because a list of only wins always looks perfect |

## 4. Customers and privacy
| Question | Where the answer goes |
|---|---|
| How will you describe customers so that you know who they are and a stranger doesn't? | Write down five examples now. Keep the key in your head, not in the app |
| Which industries do they fall into? | `INDUSTRIES` in `src/portfolio/customers.ts` |
| What do your employment and confidentiality agreements say about keeping notes on your work? | Read them first. They decide what goes in at all |
| Is there anything that must never be written here? | Your own rule. Add it to "What to leave out" in `docs/guide/journal.md` |
| Will you share a portfolio by link, as a PDF only, or not at all? | For PDF only, skip the public site in `docs/SETUP.md` and leave `SHARE_URL` empty |

## 5. Your portfolio
| Question | Where the answer goes |
|---|---|
| Who will read it: a hiring manager, a client, your own manager? | In the app: **Who it's for** on Portfolio |
| What are your core values, in your own words? | In the app: **Edit the words** |
| Have you built anything on your own time that you'd show? | `src/portfolio/projects.ts` lists the projects on offer. Replace the examples |
| Is there anything you don't want on it? | Leave it unticked. Nothing is shared until you choose it |

## 6. Your days
| Question | Where the answer goes |
|---|---|
| Which time zone are you in? | `TIME_ZONE` in `wrangler.jsonc` |
| Do you want an email at 5am after a day with nothing written down? | Needs Cloudflare Email Routing. Otherwise remove `send_email` from `wrangler.jsonc` |
| Which days do you work? | In the app: **Change reminders** on Journal |
| Which holidays do you get? | `isHoliday` in `worker/remind.ts` starts with common US ones |

## 7. Running it
| Question | Where the answer goes |
|---|---|
| Only on your own computer, or online so your phone can reach it? | On your computer, stop after the README. Online, follow `docs/SETUP.md` |
| Which email should be allowed in? | The `ALLOWED_EMAIL` secret on Cloudflare, never the code |
| Do you have a domain name? | `wrangler.jsonc` and `wrangler.share.jsonc` |
| Will your copy of the code be public or private? | Private is safer. If it's public, never commit anything real |

## When you're done
1. Run `npm run build`, `npm test` and `npm run test:sql`. If you changed stages, types or words, some tests will need the new ones.
2. Rebuild the sample with `npm run db:demo` and look at every page on a phone and a computer.
3. Check that `docs/DESIGN_GUIDE.md` matches what you built, and update `CLAUDE.md` with your other choices, so the next session keeps to them.
4. Start the app with an empty database, bring in your resume, and star about five highlights.
