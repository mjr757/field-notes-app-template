---
name: setup
description: Interview the owner and turn this copy of Field Notes into their own app, with their own design, words and settings. Use when someone asks to set up, customize, rename, retheme or personalize the app.
---

# Set up this copy

Read `docs/SETUP_INTERVIEW.md` first. It has every question and the place each answer goes.

## The interview
1. **Start with design.** Before anything else, ask whether they have a design guide, brand guide, pictures, sketches or screenshots to share, then ask for their ideas: what they like, what they dislike, and what the app should feel like. If they share a guide, read it and follow it.
2. Ask one section at a time, two to four questions per message, in plain words. Offer an example answer for each. Let them skip anything.
3. The look in this copy is only a plain start. Don't offer it as a finished choice. If they have no ideas yet, suggest two or three different directions that come from their own answers, and show each as a picture. If they want to skip design for now, leave the plain look, keep the status line in `docs/DESIGN_GUIDE.md` at "not filled in," and bring it up again at the end.
4. Write their design answers in `docs/DESIGN_GUIDE.md` and have them check it before you build. Take the feeling from things they like. Never copy another person's or company's design, artwork or logo.
5. If their work has no deals, ask what they finish instead. Offer to rename Deals to fit, or to hide Deals and Dashboard.
6. Read the whole plan back in a short list and get a yes before you change anything.

## Rules
- **Nothing private goes in the code.** Their name, employers, coworkers, customers, amounts and email stay out of files, samples, tests and commits. Tell them where in the app to type it.
- **Customers are described, never named.** If they give you a company's name, don't repeat it or write it down. Help them find a description.
- Ask whether they've checked what their employer allows before they record anything about work. Don't give legal advice.
- Use invented data for every test and picture.
- Don't deploy, buy a domain or create accounts unless they ask.

## Making the changes
1. Work on a new branch.
2. Start with the name, colors, type and words in the design guide. The career picture comes after they approve those. Show them pictures at 400 and 1360 pixels wide before you go on.
3. Change stages or types in the code and in a new migration together. Never edit a migration that has already been applied to a database with real data in it.
4. Keep the guide in step: every screen has a page in `docs/guide/`.
5. Run `npm run build`, `npm test` and `npm run test:sql`. Update tests that check wording they chose to change. Never remove a test about privacy.
6. Keep `docs/DESIGN_GUIDE.md` in step with what you built, and write their other choices into `CLAUDE.md`, without anything private.
7. Finish with what changed, what's left, and the first thing to do in the app: bring in a resume.
