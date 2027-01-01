// Uses every screen the way its owner would, at phone and desktop width. Needs `npm run dev` and demo data.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const url = process.env.APP_URL ?? "http://localhost:5173";
const shots = "tests/shots"; mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
// The sample is built as if today were December 22, 2026, so the browser thinks so too: SAMPLE_TODAY=2026-12-22 npm run db:demo
const NOW = new Date("2026-12-22T12:00:00");

async function go(width) {
  const c = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", hasTouch: width < 600 }); await c.clock.setFixedTime(NOW);
  const p = await c.newPage(); const errors = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const tag = `${width}-${Date.now()}`;
  const shot = async (n) => { await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/${width}-${n}.png`, fullPage: !["story", "flags", "flags-saved", "form", "praise", "find", "remind"].includes(n) }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${n} scrolls sideways at ${width}`); };
  const at = (h) => p.evaluate((x) => { location.hash = x; }, h);
  const drawer = p.locator("#drawer"), toast = p.locator("#toast");

  const btn = (n, o = {}) => p.getByRole("button", { name: n, exact: true, ...o }), dbtn = (n) => drawer.getByRole("button", { name: n, exact: true });
  { const asked = [], on = (r) => { if (r.url().includes("/api/state")) asked.push(r.url()); }; p.on("request", on); const page = await p.goto(url); await p.getByRole("heading", { name: "Avery Collins" }).waitFor(); p.off("request", on);
    assert.equal(asked.length, 0, "the record comes with the page"); assert.equal(page.headers()["cache-control"], "no-store", "a device never stores the page, because the record is in it"); assert.equal(await p.locator("#record").count(), 0); }
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1900); await shot("career");
  assert.ok(await p.evaluate(() => { const r = document.querySelector(".tl-job:last-child").getBoundingClientRect(); return r.left < innerWidth && r.right <= innerWidth + 4; }), "the timeline opens at today");
  assert.equal(await p.locator("#strip").count(), 0, "no number bar"); assert.equal(await p.getByText("Credentials").count(), 0);
  // the menu folds, stays folded, and opens again
  if (width > 860) { const w = () => p.locator("#rail").evaluate((x) => x.offsetWidth); assert.ok(await w() > 180); await btn("Collapse menu").click(); assert.ok(await w() < 80); await shot("folded"); await p.reload(); await p.locator(".fold").waitFor(); assert.ok(await w() < 80, "forgot it was folded"); await p.getByRole("link", { name: "Journal" }).click(); await p.locator("#draft").waitFor(); await at("career"); await btn("Open menu").click(); assert.ok(await w() > 180); }
  // markers are exactly the starred bullets, and results by year show under one bullet
  const starred = await p.evaluate(async () => (await (await fetch("/api/state?today=2026-12-22")).json()).accomplishments.filter((a) => a.starred).reduce((n, a) => n + Math.max(1, a.by_year.length), 0)); assert.ok((await p.locator(".tl-years span").allTextContents()).includes("2025"), "years under the timeline"); assert.equal(await p.locator(".tl-dot").count(), starred); assert.equal(await p.locator(".bullets .yrs > div").count(), 3);
  await p.locator(".tl-dot").first().focus(); await p.keyboard.press("Enter"); await drawer.getByText("Found 300 missing jackets before the holiday rush").waitFor(); await shot("story"); await p.keyboard.press("Escape"); await drawer.waitFor({ state: "detached" });
  // journal: draft survives, undo returns the words
  await at("journal"); await p.locator("#draft").fill(`- Helped Dana prep ${tag}. It went well.\n- Need to send notes ${tag}`); await p.locator(".noticed", { hasText: "Dana Ruiz" }).waitFor(); await shot("journal");
  await p.reload(); assert.match(await p.locator("#draft").inputValue(), new RegExp(tag), "draft survives a reload");
  const entry = p.locator(".ent", { hasText: tag }); await btn("File this entry").click(); await entry.waitFor(); assert.equal(await p.locator("#draft").inputValue(), "");
  await toast.getByRole("button", { name: "Undo" }).click(); await entry.waitFor({ state: "detached" }); assert.match(await p.locator("#draft").inputValue(), new RegExp(tag));
  await btn("File this entry").click(); await entry.waitFor();
  // loose end ticks and stays ticked
  const end = p.locator(".ck", { hasText: tag }); await end.click(); await p.locator(".ck[aria-pressed=true]", { hasText: tag }).waitFor(); await p.reload(); await p.locator(".ck[aria-pressed=true]", { hasText: tag }).waitFor();
  // the same entry shows in the week and the month, and the back button works
  await btn("Week").click(); await p.locator(".wk button", { hasText: tag }).waitFor(); await shot("week"); await p.locator(".li", { hasText: tag }).getByRole("button", { name: "Add as a career bullet" }).waitFor();
  await btn("Earlier").click(); await p.locator(".sumry").waitFor(); await btn("Month").click(); await p.locator(".cal").waitFor(); await shot("month"); await p.goBack(); await p.locator(".wk").waitFor(); await btn("Day").click();
  // entry becomes a bullet, linked both ways
  await entry.getByRole("button", { name: "Add as a career bullet" }).click(); const title = `Helped Dana prep ${tag}. It went well.`, bullet = p.locator(".bullets li", { hasText: tag });
  assert.equal(await drawer.getByLabel("Your bullet").inputValue(), title); if (!(await drawer.getByLabel("Strengths it shows").isVisible())) await drawer.getByText("Prepare it for an interview").click(); await drawer.getByLabel("Strengths it shows").fill("mentoring,"); await drawer.getByLabel("Strengths it shows").fill("coaching"); await shot("form");
  await dbtn("Save").click(); await dbtn("Edit").waitFor(); assert.ok(await dbtn("Coaching").isVisible(), "reuses the existing strength's spelling");
  await drawer.getByRole("button", { name: /Your entry from/ }).click(); await dbtn(title).click();
  // edit, then a stale save is refused
  await dbtn("Edit").click(); await drawer.getByLabel("The number to lead with").fill("3 calls"); await dbtn("Save").click(); await drawer.getByText("3 calls", { exact: true }).waitFor();
  const stale = await p.evaluate(async (t) => { const d = new Date().toISOString().slice(0, 10), s = await (await fetch(`/api/state?today=${d}`)).json(); const a = s.accomplishments.find((x) => x.title.includes(t)); return (await fetch(`/api/accomplishments/${a.id}`, { method: "PUT", body: JSON.stringify({ ...a, updated_at: "2020-01-01T00:00:00Z" }) })).status; }, tag);
  assert.equal(stale, 409, "stale edit refused");
  // unsaved changes are protected from Close, and from the browser's back button
  await dbtn("Edit").click(); await drawer.getByLabel("The number to lead with").fill("oops"); p.once("dialog", (d) => d.dismiss()); await dbtn("Close").click(); assert.ok(await drawer.getByLabel("The number to lead with").isVisible(), "kept unsaved form");
  p.once("dialog", (d) => d.dismiss()); await at("career"); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => location.hash), "#journal"); assert.equal(await drawer.getByLabel("The number to lead with").inputValue(), "oops");
  p.once("dialog", (d) => d.accept()); await dbtn("Close").click();
  // praise: saved private, agreed, then changed words need asking again; survives deleting and restoring its bullet
  await at("career"); await bullet.locator(".bt").click(); await dbtn("Save praise for this").click(); await drawer.getByLabel("What did they say?").fill(`Great help ${tag}`); await drawer.getByLabel("Who said it?").fill("Priya Shah"); await dbtn("Save").click();
  await dbtn("They agreed").click(); await drawer.getByText("It won't be added on its own").waitFor(); await shot("praise"); await dbtn("Edit").click(); await drawer.getByLabel("What did they say?").fill(`Greatest help ${tag}`); await dbtn("Save").click(); await drawer.getByText("You haven't asked").waitFor();
  const shareable = await p.evaluate(async () => (await fetch("/api/praise", { method: "POST", body: JSON.stringify({ id: crypto.randomUUID(), quote: "x", from_name: "y", permission: "named" }) })).status); assert.equal(shareable, 400, "can't save praise as shared");
  await dbtn(title).click(); await dbtn("Delete").click(); await toast.getByRole("button", { name: "Undo" }).click(); await toast.getByText("Undone").waitFor(); await bullet.locator(".bt").click(); await drawer.getByText(`Greatest help ${tag}`).waitFor(); await p.keyboard.press("Escape");
  // find, then a person and what was written about them
  if (width < 860) { await btn("More").click(); await dbtn("Find").click(); } else await btn("Find").click(); await p.getByPlaceholder(/Find a bullet/).fill(tag); assert.ok(await p.locator("#hits .li").count() >= 3); await shot("find"); await p.getByPlaceholder(/Find a bullet/).fill("dana ruiz"); await p.locator("#hits .li", { hasText: "Sales engineer" }).first().click(); await drawer.locator(".ent", { hasText: tag }).waitFor(); await dbtn("Close").click();
  // people are added with a company and title, and saved people are picked from a list. The rest is in e2e-people.mjs
  await at("journal"); const pickPerson = p.getByLabel("Choose a person"); await btn("Add a person").click(); await drawer.getByLabel("Name", { exact: true }).fill(`Sam ${tag}`); await drawer.getByLabel("Job title").fill(`Analyst ${tag}`); await dbtn("Save").click(); await drawer.getByText(`Analyst ${tag} at Quillmark Software.`).waitFor(); await dbtn("Close").click();
  await pickPerson.selectOption({ label: `Sam ${tag}, Analyst ${tag}` }); await dbtn("Edit").click(); await dbtn("Remove person").click(); await drawer.waitFor({ state: "detached" }); await p.reload(); await p.locator("#draft").waitFor();
  // the 5am email and the days it covers
  await at("journal"); const email = await p.evaluate(async () => (await (await fetch("/api/state?today=2026-12-22")).json()).email);
  if (!email) assert.equal(await btn("Change reminders").count(), 0, "nothing mentions an email that can't be sent");
  else {
    const put = (b) => p.evaluate((x) => fetch("/api/reminder", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) }).then((r) => r.status), b);
    if (width > 860) { await put({ enabled: true, days: [1, 2, 3, 4, 5] }); await p.reload(); }
    await btn("Change reminders").click(); await shot("remind");
    if (width > 860) { /* one shared setting, so only one run changes it */
      const box = drawer.getByLabel("Email me at 5am"), fri = drawer.getByLabel("Fri"); await box.click(); await toast.getByText("5am email is off").waitFor(); await fri.waitFor({ state: "detached" }); await box.click(); await toast.getByText("5am email is on").waitFor();
      await fri.click(); await toast.getByText("Days saved").waitFor(); await p.reload(); await at("journal"); await btn("Change reminders").click(); assert.equal(await fri.isChecked(), false, "days are kept"); assert.equal(await drawer.getByLabel("Mon").isChecked(), true);
      assert.equal(await put({ days: [] }), 400); assert.equal(await put({ days: [7] }), 400);
      await put({ days: [1] }); await p.reload(); await at("journal"); await btn("Change reminders").click(); await drawer.getByLabel("Mon").click(); await drawer.getByText("Keep at least one day.").waitFor(); assert.equal(await drawer.getByLabel("Mon").isChecked(), true); await put({ days: [1, 2, 3, 4, 5] });
    }
    await dbtn("Close").click();
  }
  // time off: marked, striped, named, never marked twice, changed, removed, undone
  { const off = p.locator("#timeoff"), key = p.locator(".offrow", { hasText: tag }); assert.ok(await off.evaluate((x) => x === x.parentElement.lastElementChild), "time off is last in the side column"); assert.equal(await off.locator(".mg .h").allTextContents().then((x) => x.join("")), "SMTWTFS"); assert.match(await off.locator(".mg button").first().getAttribute("aria-label"), /^Sunday/);
    // a free day between the newest entries, so its row shows in Recent days
    const free = await p.evaluate(async (skip) => { const s = await (await fetch("/api/state?today=2026-12-22")).json(), d = new Date(); for (let i = 1; i < 60; i++) { d.setDate(d.getDate() - 1); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; if (d.getDay() % 6 && !s.time_off.some((t) => t.start_date <= k && k <= t.end_date) && !skip--) return { k, name: d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), back: (new Date().getFullYear() - d.getFullYear()) * 12 + new Date().getMonth() - d.getMonth() }; } }, width < 600 ? 0 : 1); // both widths run at once, so they use different days
    for (let i = 0; i < free.back; i++) await off.getByRole("button", { name: "Earlier month" }).click();
    await off.locator(`.mg button[aria-label^="${free.name}"]`).click(); await btn("Mark as time off").click(); await off.getByText("Pick a reason first").waitFor(); await off.getByRole("button", { name: "Vacation", exact: true }).click(); await off.getByLabel("Name it, if you like").fill(`Off ${tag}`); await shot("time-off"); await btn("Mark as time off").click(); await key.waitFor();
    const twice = await p.evaluate(async (k) => { const r = await fetch("/api/time-off", { method: "POST", body: JSON.stringify({ id: crypto.randomUUID(), start_date: k, end_date: k, kind: "other" }) }); return [r.status, (await r.json()).error]; }, free.k); assert.deepEqual(twice, [409, "Some of those days are already marked."]);
    await at(`journal/week/${free.k}`); await p.locator(".wk .offday", { hasText: tag }).waitFor(); await shot("week-off"); await at(`journal/month/${free.k}`); await p.locator(".cal").waitFor(); await shot("month-off"); await at("journal");
    // a week picked by tapping its holiday covers the whole week, and the holiday keeps its name
    { const y = 2028 + (width < 600 ? 0 : 1), hol = `${y}-07-04`, ids = await p.evaluate(async (h) => { const id = crypto.randomUUID(); await fetch("/api/time-off", { method: "POST", body: JSON.stringify({ id, start_date: h, end_date: h, kind: "holiday", label: "Test holiday" }) }); return [id]; }, hol); await p.reload(); await off.waitFor();
      const title = off.locator("b[aria-live]"); while ((await title.textContent()) !== `July ${y}`) await off.getByRole("button", { name: "Later month" }).click();
      await btn("Whole week").click(); await off.locator('.mg button[aria-label*="July 4, Test holiday"]').click(); await off.getByText("5 workdays").waitFor(); await off.getByRole("button", { name: "Vacation", exact: true }).click(); await btn("Mark as time off").click(); await toast.getByText("Time off saved").waitFor(); assert.equal(await off.locator('.mg button[aria-label*="July 4, Test holiday"]').count(), 1);
      await p.evaluate(async ([id, h]) => { const s = await (await fetch("/api/state?today=2026-12-22")).json(); for (const t of s.time_off.filter((t) => t.id === id || (t.start_date <= h && h <= t.end_date))) await fetch(`/api/time-off/${t.id}`, { method: "DELETE" }); }, [ids[0], hol]); await p.reload(); await key.waitFor(); }
    await key.click(); await off.getByRole("button", { name: "Day off", exact: true }).click(); await btn("Save changes").click(); await toast.getByText("Time off saved").waitFor(); await off.locator(".tf").waitFor({ state: "detached" });
    await key.click(); await btn("Remove").click(); await key.waitFor({ state: "detached" }); await toast.getByRole("button", { name: "Undo" }).click(); await key.waitFor(); await key.click(); await btn("Remove").click(); await key.waitFor({ state: "detached" }); }
  // remove, restore, remove, purge
  await entry.getByRole("button", { name: /Open the entry/ }).click(); await dbtn("Remove entry").click(); await entry.waitFor({ state: "detached" }); await p.getByRole("button", { name: /^Show \d+/ }).click(); await p.locator(".gone", { hasText: tag }).first().click();
  await dbtn("Restore entry").click(); await dbtn("Remove entry").waitFor(); await dbtn("Remove entry").click(); await drawer.waitFor({ state: "detached" });
  await p.locator(".gone", { hasText: tag }).first().click(); p.once("dialog", (d) => d.accept()); await dbtn("Delete permanently").click(); await toast.getByText("permanently").waitFor();
  // only the purged entry goes; the earlier undone copy stays restorable, and the bullet is kept
  await p.waitForFunction((t) => [...document.querySelectorAll(".gone")].filter((x) => x.textContent.includes(t)).length === 1, tag);
  await at("career"); await bullet.waitFor();
  // a star adds a marker and a highlight, and taking it off removes both; bullets can be reordered
  const flag = p.locator(`.tl-dot[data-tip*="${tag}"]`); assert.equal(await flag.count(), 0, "a new bullet has no marker"); await bullet.locator(".star").click(); await flag.waitFor({ state: "attached" }); await p.locator(".hl", { hasText: tag }).waitFor(); await bullet.locator(".star").click(); await flag.waitFor({ state: "detached" });
  const place = () => p.locator(".bullets li").evaluateAll((l, t) => l.findIndex((x) => x.textContent.includes(t)), tag), was = await place(); await bullet.locator(".bt").click(); await dbtn("Move up").click(); await p.waitForFunction(([t, n]) => [...document.querySelectorAll(".bullets li")].findIndex((x) => x.textContent.includes(t)) < n, [tag, was]); await dbtn("Close").click();
  // one line covering several years splits, and the full line is kept
  await btn("Add a bullet").click(); await drawer.getByLabel("Your bullet").fill(`Sales ${tag}: $2M in 2025 (120% quota) and $1M in 2024 across teams`); await dbtn("Split this into 2025, 2024").click(); assert.equal(await drawer.getByLabel("Short version for Career").inputValue(), `Sales ${tag} across teams`); await shot("form-years"); await dbtn("Save").click(); await dbtn("Edit").waitFor(); await drawer.locator(".yrs", { hasText: "120% quota" }).waitFor(); await drawer.getByText(`Sales ${tag}: $2M in 2025`).waitFor(); await dbtn("Close").click(); await p.locator(".bt", { hasText: `Sales ${tag} across teams` }).waitFor();
  // starred, it gets a marker for each year, and both open the same bullet
  const sales = p.locator(".bullets li", { hasText: `Sales ${tag}` }), pair = p.locator(`.tl-dot[data-tip*="Sales ${tag}"]`); await sales.locator(".star").click(); await pair.nth(1).waitFor({ state: "attached" }); assert.equal(await pair.count(), 2); await pair.first().focus(); await p.keyboard.press("Enter"); await drawer.getByText(`Sales ${tag}: $2M in 2025`).waitFor(); await dbtn("Close").click();
  // each marker can say something else, move or be hidden, and the bullet itself doesn't change
  await sales.locator(".bt").click(); await dbtn("Edit markers").click(); const g25 = drawer.getByRole("group", { name: "$2M in 2025" }), g24 = drawer.getByRole("group", { name: "$1M in 2024" }); await g25.getByLabel("What it says").fill(`My words ${tag}`); await g25.getByLabel("Date").fill("2025-11-03"); await g24.getByLabel("Show this marker").uncheck(); await shot("flags"); await dbtn("Save").click(); await drawer.getByText("Nov 2025").waitFor();
  const own = p.locator(`.tl-dot[data-tip="My words ${tag}"]`); assert.equal(await own.count(), 1); assert.equal(await pair.count(), 0); await drawer.getByText(`Sales ${tag}: $2M in 2025`).waitFor(); await shot("flags-saved");
  await dbtn("Edit markers").click(); await g25.getByLabel("What it says").fill(""); await g24.getByLabel("Show this marker").check(); await dbtn("Save").click(); await dbtn("Edit markers").waitFor(); assert.equal(await pair.count(), 2, "empty words go back to automatic"); await dbtn("Close").click();
  // no year yet: hollow, until one tap sets it
  await btn("Add a bullet").click(); await drawer.getByLabel("Your bullet").fill(`Undated ${tag}`); await drawer.getByLabel("Star it as a career highlight").check(); await dbtn("Save").click(); await dbtn("Edit").waitFor(); const lone = p.locator(`.tl-dot[data-tip*="Undated ${tag}"]`); await p.locator(`.tl-dot.open[data-tip*="Undated ${tag}"]`).waitFor({ state: "attached" }); await dbtn("2025").click(); await drawer.locator(".chip[aria-pressed=true]", { hasText: "2025" }).waitFor(); assert.equal(await p.locator(`.tl-dot.open[data-tip*="Undated ${tag}"]`).count(), 0); assert.equal(await lone.count(), 1); await shot("year");
  await dbtn("Edit marker").click(); await drawer.getByLabel("What it says").fill(`Solo ${tag}`); await drawer.getByLabel("Date").fill("2025-03-09"); await dbtn("Save").click(); await drawer.getByText("Mar 2025").waitFor(); assert.equal(await p.locator(`.tl-dot[data-tip="Solo ${tag}"]`).count(), 1); await dbtn("Close").click();
  // start from a resume: nothing saved until the end, then the checklist reacts
  await at("setup"); await p.locator("#resume").fill("hello"); await btn("Read it").click(); await p.getByText("couldn't find any roles").waitFor();
  await p.locator("#resume").fill(`Tester, ${tag}, Jan 2016 to Dec 2016\n- Cut waiting from 9 days to 2 days\n- Skip me\n- Wrote the guide`); await btn("Read it").click(); await p.getByText("1 role, 3 bullets.").waitFor(); await p.locator(".opt", { hasText: "Skip me" }).click(); await shot("setup");
  await btn("Save to my career").click(); await toast.getByText("Saved 2 bullets to your career").waitFor(); await p.waitForFunction(() => location.hash === "#career"); const mine = p.locator(`.tl-job[aria-label*="${tag}"]`); await mine.focus(); await p.keyboard.press("Enter"); await p.locator(".bt", { hasText: "Wrote the guide" }).waitFor(); assert.deepEqual(await p.locator(".bt").allTextContents(), ["Cut waiting from 9 days to 2 days", "Wrote the guide"], "your words, in your order");
  // the same resume again, with its bullets lost: adds only what's new, to the job already there
  await at("setup"); await p.locator("#resume").fill(`Tester, ${tag}, Jan 2016 to Dec 2016\nCut waiting from 9 days to 2 days\nRebuilt the whole intake process for the team\nHobbies`); await btn("Read it").click(); await p.getByText("Already in your record").waitFor(); await p.getByText("1 line I didn't use").waitFor(); assert.equal(await p.locator(".opt").count(), 1, "saved bullets aren't offered twice"); await btn("Save to my career").click(); await toast.getByText("Saved 1 bullet").waitFor(); await p.waitForFunction(() => location.hash === "#career"); await mine.focus(); await p.keyboard.press("Enter"); await p.locator(".bt", { hasText: "Rebuilt the whole intake" }).waitFor();
  assert.equal(await p.evaluate(async (t) => (await (await fetch("/api/state?today=2026-01-01")).json()).roles.filter((r) => r.company === t).length, tag), 1, "job was duplicated");
  // every job is labeled, reachable, and picking one takes you to it
  const labels = await p.locator(".tl-job span").allTextContents(); assert.ok(labels.some((x) => x.includes(tag))); assert.equal(await p.getByRole("button", { name: /See (earlier|later)/ }).count(), 0); await p.locator(".tl").evaluate((x) => { x.scrollLeft = 0; });
  await p.locator(`.tl-job[aria-label*="${tag}"]`).click(); await p.locator("#role h2", { hasText: "Tester" }).waitFor(); await p.waitForFunction(() => { const r = document.querySelector("#role h2").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  await at("guide/needed"); const card = p.locator(".panel", { has: p.getByRole("heading", { name: tag }) }); await card.getByText("1 of 1").waitFor(); await shot("needed");
  // a role with bullets can't be deleted until they're gone
  await at("career"); await btn("Edit role").click(); await dbtn("Delete").click(); await drawer.getByText("Move or delete this role's bullets first.").waitFor(); await dbtn("Close").click();
  await p.evaluate(async (t) => { const s = await (await fetch(`/api/state?today=2026-01-01`)).json(), r = s.roles.find((x) => x.company === t); for (const a of s.accomplishments.filter((x) => x.role_id === r.id || x.title.includes(t))) await fetch(`/api/accomplishments/${a.id}`, { method: "DELETE" }); await fetch(`/api/roles/${r.id}`, { method: "DELETE" }); for (const k of s.praise.filter((x) => x.quote.includes(t))) await fetch(`/api/praise/${k.id}`, { method: "DELETE" }); }, tag);
  for (const g of ["how", "how/journal", "how/deals", "how/guide", "stored", "behind"]) { await at(`guide/${g}`); await p.locator(".doc h2, .doc p").first().waitFor(); await shot(`guide-${g.replace("/", "-")}`); }
  assert.deepEqual(errors.filter((e) => !/40[09]/.test(e)), []);
  await c.close(); console.log(`ok ${width}`);
}
// One at a time: both use the same bullets, and moving one while the other saves is refused as a stale edit.
try { for (const w of [400, 1360]) await go(w).catch((e) => { console.error(w, e.message.slice(0, 900)); process.exitCode = 1; }); } finally { await browser.close(); }
