// The three-page portfolio: your words, totals from deals, a shared copy and the PDF. Needs both dev servers and demo data. Run it last: it gives the sample its words.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const url = process.env.APP_URL ?? "http://localhost:5173", shots = "tests/shots"; mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
// The sample is built as if today were December 22, 2026, so the browser thinks so too: SAMPLE_TODAY=2026-12-22 npm run db:demo
const NOW = new Date("2026-12-22T12:00:00");
for (const width of [1360, 400]) {
  const c = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" }), p = await c.newPage(), errors = []; p.setDefaultTimeout(8000); await c.clock.setFixedTime(NOW);
  const watch = (x) => { x.on("pageerror", (e) => errors.push(e.message)); x.on("console", (m) => m.type() === "error" && errors.push(m.text())); }; watch(p);
  const btn = (n) => p.getByRole("button", { name: n, exact: true }), drawer = p.locator("#drawer"), pf = p.locator(".pf"), wide = async (x, n) => assert.equal(await x.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${n} scrolls sideways at ${width}`);
  await p.goto(url); await p.locator(".ph").waitFor();
  const words = { role: "Sample role", hook: "Sample hook", about: "Sample about", quota: { year: "2025", percent: 150 }, claims: [{ big: "#1", label: "sample claim" }], extra: { big: "5 of 10", head: "sample head", text: "sample text" }, before: "", note: "Sample footnote.", values: ["One", "Two", "Three", "Four", "Five"].map((n) => ({ name: `Value ${n}`, text: "What it means. ".repeat(14) })) };
  const save = (w) => p.evaluate(async (b) => (await fetch("/api/portfolio-words", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) })).status, w);
  assert.equal(await save({ ...words, quota: { year: "25", percent: 150 } }), 400, "a two-digit year is refused"); errors.length = 0;
  // the sample's first reader has a pitch, which would replace the opening line
  await p.evaluate(async () => { const a = (await (await fetch("/api/state?today=2026-12-30")).json()).audiences[0]; await fetch(`/api/audiences/${a.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...a, pitch: null }) }); });
  assert.equal(await save(words), 200); await p.goto(`${url}/#portfolio`); await p.reload(); await pf.getByRole("heading", { name: "The Results" }).waitFor(); await p.evaluate(() => document.fonts.ready);
  for (const t of ["Sample hook", "150%", "Sample footnote.", "Value Five"]) await pf.getByText(t).first().waitFor();
  assert.equal(await pf.locator(".pace:visible").count(), 1, "one chart for each width"); await wide(p, "portfolio"); await p.screenshot({ path: `${shots}/${width}-portfolio-three.png`, fullPage: true });
  // parts can be left off, and the words can change
  await btn("Core values").click(); await pf.getByRole("heading", { name: "What I Value" }).waitFor({ state: "detached" }); await btn("Core values").click(); assert.equal(await p.getByRole("heading", { name: "Which Work?" }).count(), 0); await btn("Selected work").click(); await pf.getByRole("heading", { name: "Selected Work" }).waitFor(); await btn("Selected work").click();
  await btn("Edit the words").click(); await drawer.getByLabel("Opening line").fill(`Hook ${width}`); await drawer.getByLabel("Project 1", { exact: true }).fill(`Project ${width}`); await drawer.getByLabel("What project 1 is").fill("A long line about it. ".repeat(9).trim()); await drawer.getByLabel("Percent of quota").fill(""); await drawer.getByRole("button", { name: "Save" }).click(); await drawer.getByText("or leave both blank").waitFor(); await drawer.getByLabel("Percent of quota").fill("150"); await p.screenshot({ path: `${shots}/${width}-portfolio-words.png` }); await wide(p, "words"); await drawer.getByRole("button", { name: "Save" }).click(); await pf.getByText(`Hook ${width}`).waitFor();
  // the customer list is a choice. It shows each customer as described, with an industry and size.
  assert.equal(await pf.getByText("The Customer List").count(), 0, "the customer list is off until it's added"); await btn("Customer list").click(); await pf.getByRole("heading", { name: "The Customer List" }).waitFor(); await pf.getByText(/Fortune (100|500) trucking company/).first().waitFor(); await p.locator("[role=status]", { hasText: "no industry yet" }).waitFor(); await wide(p, "customer list"); await pf.locator(".p-cust").screenshot({ path: `${shots}/${width}-customer-list.png` });
  const rank = width > 600 ? "100" : "500"; await btn("Customer details").click(); await drawer.getByRole("heading", { name: "Customer Details" }).waitFor(); await p.screenshot({ path: `${shots}/${width}-details.png` }); await drawer.getByRole("button", { name: /^The trucking company/ }).click(); await drawer.getByLabel(/^Fortune list/).selectOption(rank); await p.screenshot({ path: `${shots}/${width}-detail.png` });
  await drawer.getByRole("button", { name: "Save" }).click(); await drawer.getByRole("heading", { name: "Customer Details" }).waitFor(); await drawer.getByRole("button", { name: "Close" }).click(); await pf.getByText(`Fortune ${rank} trucking company`).first().waitFor();
  // a deal can't be saved under something that reads like a company's legal name
  assert.equal(await p.evaluate(async () => { const s = await (await fetch("/api/state?today=2026-12-22")).json(); return (await fetch("/api/past", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deals: [{ id: crypto.randomUUID(), role_id: s.roles[0].id, name: "Sample Widgets, Inc.", size: 1, on: "2025-01-01" }] }) })).status; }), 400); errors.length = 0;
  // a stranger gets the same page, and no product or private note
  await btn("Create a link").click(); await p.getByLabel(/I've read the whole page/).check(); await btn("Create link").click(); const link = await p.getByLabel("Your link").inputValue(), q = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage(); watch(q);
  assert.equal((await q.goto(link)).status(), 200); const seen = await q.locator("body").innerText(); for (const t of [`Hook ${width}`, `Project ${width}`, "The Results", "The Customer List", `Fortune ${rank} trucking company`, "What I Value"]) assert.ok(seen.includes(t), `${t} missing for a stranger`); for (const no of ["Stock counter", "The airline", "Dana Ruiz"]) assert.ok(!seen.includes(no), `${no} leaked`); await wide(q, "public");
  // on paper: a Letter page for each part, and nothing cut off
  for (const [x, n] of [[p, "app"], [q, "link"]]) {
    if (x === p) await btn("Full screen").click();
    await x.setViewportSize({ width: 816, height: 1056 }); await x.emulateMedia({ media: "print" });
    const cut = await x.evaluate(() => [...document.querySelectorAll(".sheet1")].map((e) => e.scrollHeight - e.clientHeight)); assert.deepEqual(cut, [0, 0, 0, 0], `${n}: something is cut off in the PDF`);
    const pdf = (await x.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1"); assert.equal(Math.max(...[...pdf.matchAll(/\/Count (\d+)/g)].map((m) => Number(m[1]))), 4, `${n} should print on four pages`);
  }
  assert.deepEqual(errors, []); await c.close();
}
// On a phone the app makes the file itself, because a phone can't be relied on to print a page.
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
for (const kind of ["android", "iphone"]) {
  const c = await browser.newContext({ viewport: { width: 400, height: 850 }, isMobile: true, hasTouch: true, acceptDownloads: true, ...(kind === "iphone" && { userAgent: iphone }) }), p = await c.newPage(), errors = []; await c.clock.setFixedTime(NOW); p.setDefaultTimeout(30000); p.on("pageerror", (e) => errors.push(e.message));
  // the iPhone refuses to share until there's a fresh tap, as Safari does when making the file took too long
  await p.addInitScript(() => { window.shared = []; window.print = () => { window.printed = true; }; let tries = 0; Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true }); Object.defineProperty(navigator, "share", { value: async ({ files }) => { if (!tries++) throw new DOMException("", "NotAllowedError"); window.shared.push([files[0].name, files[0].type, files[0].size]); }, configurable: true }); });
  await p.goto(`${url}/#portfolio`); const save = p.getByRole("button", { name: "Save as PDF", exact: true }), openIt = p.getByRole("button", { name: "Open the PDF", exact: true }); await save.waitFor(); await p.locator(".pf .p-one").waitFor();
  const [file] = await Promise.all([kind === "android" ? p.waitForEvent("download") : null, save.click()]); await openIt.waitFor(); await p.getByText("Your PDF is ready").waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, "the ready message scrolls sideways"); await p.screenshot({ path: `${shots}/400-pdf-ready-${kind}.png` });
  if (file) { assert.match(file.suggestedFilename(), /Portfolio\.pdf$/); const at = `${shots}/phone.pdf`; await file.saveAs(at); const text = readFileSync(at, "latin1"); assert.ok(text.startsWith("%PDF")); assert.equal(Math.max(...[...text.matchAll(/\/Count (\d+)/g)].map((m) => Number(m[1]))), 3, "a phone's PDF has three pages"); }
  else { assert.deepEqual(await p.evaluate(() => window.shared), [], "nothing shared yet"); await openIt.click(); await p.waitForFunction(() => window.shared.length === 1); const [[name, type, size]] = await p.evaluate(() => window.shared); assert.match(name, /Portfolio\.pdf$/); assert.equal(type, "application/pdf"); assert.ok(size > 10000); }
  assert.ok(!(await p.evaluate(() => window.printed)), "a phone never prints");
  // changing the page asks for a new file, and a failure says so
  await p.getByRole("button", { name: "Core values", exact: true }).click(); await save.waitFor(); await p.route("**/api/portfolio-pdf", (r) => r.fulfill({ status: 503, json: { error: "The PDF couldn't be made. Try again in a minute." } })); await save.click(); await p.getByRole("alert").getByText("couldn't be made").waitFor(); assert.ok(await save.isEnabled());
  assert.deepEqual(errors, []); await c.close();
}
await browser.close(); console.log("PORTFOLIO PASSED");
