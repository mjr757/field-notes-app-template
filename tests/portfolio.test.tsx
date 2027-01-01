import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Accomplishment, State } from "../src/data.ts";
import { ordered, snapshot } from "../src/portfolio/build.ts";
import { customerList, detailOf, says, unsorted } from "../src/portfolio/customers.ts";
import { KEYS, PROJECTS } from "../src/portfolio/projects.ts";
import { PortfolioPage } from "../src/portfolio/Page.tsx";
import { times } from "../src/portfolio/Brief.tsx";
import { passed, results } from "../src/portfolio/results.ts";
import { Words } from "../src/portfolio/words.ts";

const story = (id: string, p: Partial<Accomplishment> = {}): Accomplishment => ({ flag_text: null, id, role_id: "r", journal_entry_id: "SECRET-entry", opportunity_id: "SECRET-deal", title: `Title ${id}`, happened_on: "2026-04-01", date_is_approximate: false, situation: "s", action: "a", result: "z", metric: "5 days", skills: [], private_text: "SECRET-details", in_portfolio: true, in_resume: true, starred: true, position: 0, short: null, by_year: [], updated_at: "", ...p });
const state = { profile: { name: "Sam Carter", tagline: "Line", next_role: "SECRET-next", location: "City", email: "a@b.co", linkedin: "javascript:alert(1)", education: null }, roles: [{ id: "r", title: "T", company: "C", start_date: "2017-02-01", end_date: null, summary: "Sum", scope: "SECRET-scope", grew: "SECRET-grew", updated_at: "" }],
  accomplishments: [story("in", { title: "<script>x</script>" }), story("SECRET-out", { in_portfolio: false })], people: [{ id: "p", name: "SECRET-person", relationship: null, left_off: false, updated_at: "" }], places: [{ id: "w", person_id: "p", company: "SECRET-company", title: "SECRET-title", from_year: 2020, to_year: null, still: true }], together: [{ accomplishment_id: "in", person_id: "p" }],
  praise: (["agreed", "asked", "not_asked", "declined"] as const).map((permission) => ({ id: permission, quote: permission === "agreed" ? "Great" : `SECRET-${permission}`, from_name: "SECRET-name", from_role: "Director", permission, accomplishment_id: null, updated_at: "" })),
  deals: [{ id: "d", name: "SECRET-customer", size: 1, type: "new_logo", outcome: "won", learned: "SECRET", updated_at: "", steps: [{ stage: "won", on: "2026-01-01" }] }], notes: [{ id: "n", entry_date: "2026-01-01", raw_text: "SECRET-journal", hidden_at: null }], past: [{ id: "p", name: "SECRET-past", product: "SECRET", size: 1, learned: "SECRET", updated_at: "" }], lost: [], described: [], targets: [], uplifts: [], audiences: [], criteria: [], links: [], done: [], needed: [], backup: { last_ok: null, last_error: null } } as unknown as State;

describe("what a stranger sees", () => {
  const s = snapshot(state, undefined, { years: true, deals: true, quotes: true, projects: [] }, "2026-12-22"), html = renderToStaticMarkup(<PortfolioPage p={s} />);
  test("nothing private is in the copy or the page", () => { expect(JSON.stringify(s)).not.toContain("SECRET"); expect(html).not.toContain("SECRET"); });
  test("the parts that belong there are there", () => { for (const x of ["Sam", "5 days", "Great", "Director", "1 of 1", "years of experience", "mailto:a@b.co"]) expect(html).toContain(x); expect(s.numbers[0].big).toBe("9"); });
  test("typed text can't become code or an unsafe link", () => { expect(html).not.toContain("<script>"); expect(html).not.toContain("javascript:"); });
  test("extras are off when unticked", () => { const x = snapshot(state, undefined, { years: false, deals: false, quotes: false, projects: [] }, "2026-12-22"); expect([x.numbers, x.quotes]).toEqual([[], []]); });
});
test("bullets that show the audience's strengths come first, in that order", () => {
  const l = [story("1"), story("2", { skills: ["Coaching"] }), story("3", { skills: ["proving value"] })];
  expect(ordered(l, { id: "", name: "", pitch: null, strengths: ["Proving value", "Coaching"], updated_at: "" }).map((x) => x.id)).toEqual(["3", "2", "1"]);
});
test("results by year reach the portfolio, under the short version", () => {
  const x = snapshot({ ...state, accomplishments: [story("1", { title: "Full line", short: "Quota", by_year: [{ year: "2025", value: "$2M", note: "120%" }] })] }, undefined, { years: false, deals: false, quotes: false, projects: [] }, "2026-12-22"), html = renderToStaticMarkup(<PortfolioPage p={x} />);
  for (const t of ["Quota", "2025", "$2M", "120%"]) expect(html).toContain(t); expect(html).not.toContain("Full line");
});
test("a star doesn't decide what's in the portfolio", () => {
  const x = snapshot({ ...state, accomplishments: [story("plain", { starred: false }), story("flag", { in_portfolio: false })] }, undefined, { years: false, deals: false, quotes: false, projects: [] }, "2026-12-22");
  expect(x.stories.map((y) => y.title)).toEqual(["Title plain"]);
});
describe("what stays off shared pages", () => {
  test("words written for a marker stay out of the page", () => {
    const x = snapshot({ ...state, accomplishments: [story("1", { flag_text: "SECRET-flag", by_year: [{ year: "2025", value: "v", note: "", flag: { text: "SECRET-flag" } }] })] }, undefined, { years: true, deals: true, quotes: true, projects: [] }, "2026-12-22");
    expect(JSON.stringify(x)).not.toContain("SECRET-flag"); expect(x.stories[0].years).toEqual([{ year: "2025", value: "v", note: "" }]);
  });
});
describe("personal projects", () => {
  const show = (projects: typeof KEYS[number][]) => renderToStaticMarkup(<PortfolioPage p={snapshot(state, undefined, { years: true, deals: false, quotes: true, projects }, "2026-12-22")} />);
  test("only the ticked ones appear, after the career parts", () => {
    const both = show([...KEYS]), one = show(["side-project"]);
    for (const p of PROJECTS) expect(both).toContain(`<h3>${p.title}</h3>`);
    expect(one).not.toContain("<h3>Field Notes</h3>"); expect(show([])).not.toContain("on my own time");
    const at = ["Selected work", "like to work with me", "on my own time", "talk</h2>"].map((t) => both.indexOf(t)); expect(at).toEqual([...at].sort((a, b) => a - b)); expect(at[0]).toBeGreaterThan(0);
  });
  test("job history stays off the page", () => { const html = show([...KEYS]); expect(html).not.toContain("How I got here"); expect(html).not.toContain("Sum<"); });
  test("Field Notes shows your own timeline, without marker words or your next goal", () => {
    const x = snapshot({ ...state, accomplishments: [story("SECRET-id", { title: "SECRET-title", flag_text: "SECRET-flag", in_portfolio: false }), story("plain", { starred: false, in_portfolio: false })] }, undefined, { years: true, deals: false, quotes: true, projects: [...KEYS] }, "2026-12-22"), html = renderToStaticMarkup(<PortfolioPage p={x} />);
    expect(x.career).toEqual({ on: "2026-12-22", tagline: "Line", roles: [{ company: "C", title: "T", start_date: "2017-02-01", end_date: null }], flags: [{ role: 0, month: "2026-04" }] });
    expect(JSON.stringify(x) + html).not.toContain("SECRET"); expect(html).toContain("2018"); expect(html).toContain("tl-job"); expect(html).not.toContain("<button");
    expect(snapshot(state, undefined, { years: true, deals: false, quotes: true, projects: ["side-project"] }, "2026-12-22").career).toBeUndefined();
  });
  test("a page shared before projects existed still opens", () => { const { projects: _, ...old } = snapshot(state, undefined, { years: true, deals: true, quotes: true, projects: [] }, "2026-12-22"); expect(renderToStaticMarkup(<PortfolioPage p={old} />)).toContain("Selected work"); });
});

describe("the three-page form", () => {
  const words = Words.parse({ role: "in-role", hook: "in-hook", about: "in-about", quota: { year: "2025", percent: 200 }, claims: [{ big: "in-big", label: "in-label" }], extra: { big: "in-xbig", head: "in-head", text: "in-text" }, before: "in-before", note: "in-foot", values: [{ name: "in-value", text: "in-means" }] });
  const won = (on: string, size: number) => ({ id: on, name: "SECRET-customer", product: "SECRET-product", size, on, learned: "SECRET", pov: null, type: null, years: null, annual: null, uplift: null, updated_at: "" });
  const past = [won("2024-05-01", 100000), won("2025-03-01", 400000), won("2025-11-01", 1200000), won("2026-02-01", 500000), won("2026-04-01", 600000)];
  const s = { ...state, deals: [], past, profile: { ...state.profile!, portfolio: words } } as State, o = { years: true, deals: true, quotes: false, projects: [...KEYS] };
  const x = snapshot(s, undefined, o, "2026-12-30"), html = renderToStaticMarkup(<PortfolioPage p={x} />);
  test("totals come from your deals", () => {
    expect(x.results).toMatchObject({ closed: 1600000, quota: 800000, percent: 200, average: { now: 800000, before: 100000 }, wins: 5, from: "2024-05-01", to: "2026-04-01" });
    expect(x.results!.sizes.map((y) => y.count)).toEqual([1, 2, 1, 1, 0]); expect(x.results!.sizes.reduce((n, y) => n + y.total, 0)).toBe(2800000); expect(x.results!.lines.map((l) => passed(l, 800000))).toEqual([null, "2025-11-01", "2026-04-01"]);
    expect(x.results!.latest).toEqual({ year: "2026", closed: 1100000, wins: 2, average: 550000, pov: null });
    for (const t of ["I closed $1.10M in 2026 and $1.60M in 2025.", "<b>-31%</b><strong>net growth year over year</strong><p>$1.10M in 2026, compared with $1.60M in 2025.", "<b>2</b><strong>deals won in 2026</strong><p>Average deal size of $550K.", "5 wins from May 2024 through April 2026", "* in-foot"]) expect(html).toContain(t);
    expect(renderToStaticMarkup(<PortfolioPage p={snapshot({ ...s, past: past.map((d) => (d.on === "2024-05-01" ? { ...d, size: 300000 } : d)) }, undefined, o, "2026-12-30")} />)).toContain("I closed $1.10M in 2026, nearly four times what I closed in 2024, in-before.");
  });
  test("the average leaves out renewals, and every other total keeps them", () => {
    const y = snapshot({ ...s, past: past.filter((d) => d.on < "2026").map((d) => (d.on === "2025-03-01" ? { ...d, type: "renewal" as const } : d)) }, undefined, o, "2026-12-30"), h = renderToStaticMarkup(<PortfolioPage p={y} />);
    expect(y.results).toMatchObject({ closed: 1600000, wins: 3, average: { now: 1200000, before: 100000, noRenewals: true } }); expect(h).toContain("<b>$1.20M</b><strong>average deal in 2025†</strong>"); expect(h).toContain("† Average deal size leaves out renewals that had no expansion."); expect(html).not.toContain("†");
  });
  test("2026 POVs give a success rate beside its count, and a 2026 renewal stays out of its average", () => {
    const y = snapshot({ ...s, past: past.map((d) => ({ ...d, pov: true, type: d.on === "2026-02-01" ? "renewal" as const : null })), lost: [{ id: "l", name: "SECRET-lost", product: "", on: "2026-03-01", lost_reason: null, learned: null, pov: true, updated_at: "" }] } as State, undefined, o, "2026-12-30"), h = renderToStaticMarkup(<PortfolioPage p={y} />);
    expect(y.results!.latest).toMatchObject({ wins: 2, average: 600000, noRenewals: true, pov: { won: 2, ran: 3 } });
    for (const t of ["<b>67%</b><strong>POV success rate in 2026</strong><p>2 of 3 proofs of value ended in a win.", "$600K†", "† Average deal size leaves out"]) expect(h).toContain(t); expect(JSON.stringify(y) + h).not.toContain("SECRET");
  });
  test("a page shared before 2026 was done keeps its own results", () => {
    const { latest: _, ...old } = x.results!, h = renderToStaticMarkup(<PortfolioPage p={{ ...x, brief: { ...x.brief!, extra: words.extra }, results: { ...old, lines: old.lines.slice(1) } }} />);
    for (const t of ["By April 1, 2026* I had closed more than my entire 2025 quota. In 2025, that took me until November 1.", "$800K more than my quota", "in-xbig"]) expect(h).toContain(t);
  });
  test("how many times bigger is said in words, and never rounded up quietly", () => expect([times(389, 100), times(200, 100), times(320, 100), times(150, 100), times(5000, 100)]).toEqual(["nearly four times", "two times", "more than three times", null, null]));
  test("a multi-year win counts in full, and the page never mentions its uplift", () => {
    const y = snapshot({ ...s, past: past.map((d) => (d.on === "2026-04-01" ? { ...d, years: 3, annual: 461538.46, uplift: 30 } : d)) }, undefined, o, "2026-12-30");
    expect(y).toEqual(x); expect(JSON.stringify(y) + renderToStaticMarkup(<PortfolioPage p={y} />)).not.toMatch(/uplift|annual|461/i);
  });
  test("the latest year leads page one, with the quota year and its percent after it", () => {
    const at = ["$1.10M", "NACV attained in 2026<", "$1.60M", "NACV attained in 2025<br/>200% of quota<", "in-label"].map((t) => html.indexOf(t)); expect(at.every((n) => n > 0)).toBe(true); expect(at).toEqual([...at].sort((m, n) => m - n));
    const alone = renderToStaticMarkup(<PortfolioPage p={snapshot({ ...s, past: past.filter((d) => d.on < "2026") }, undefined, o, "2026-12-30")} />); expect(alone).toContain("<b>200%</b><span>of quota in 2025</span>");
  });
  test("projects take your own words, and one you untick stays out of the copy", () => {
    const mine = { ...words, projects: [{ key: "field-notes" as const, title: "in-project", line: "in-line", who: "" }, { key: "side-project" as const, title: "UNTICKED", line: "", who: "" }] }, y = snapshot({ ...s, profile: { ...s.profile!, portfolio: mine } }, undefined, { ...o, projects: ["field-notes"] }, "2026-12-30"), h = renderToStaticMarkup(<PortfolioPage p={y} />);
    expect(h).toContain("<h3>in-project</h3><p>in-line</p></div>"); expect(JSON.stringify(y)).not.toContain("UNTICKED"); for (const p of PROJECTS) expect(html).toContain(p.line);
  });
  test("no customer, product or private detail is in the copy or the page", () => { expect(JSON.stringify(x) + html).not.toContain("SECRET"); expect(x.career).toBeUndefined(); });
  test("work is an extra you add, and each part can be left off", () => {
    expect(x.stories).toEqual([]); expect(html).not.toContain("Selected Work"); expect(renderToStaticMarkup(<PortfolioPage p={snapshot(s, undefined, { ...o, work: true }, "2026-12-30")} />)).toContain("Selected Work");
    const bare = renderToStaticMarkup(<PortfolioPage p={snapshot(s, undefined, { ...o, results: false, values: false, projects: [] }, "2026-12-30")} />); for (const t of ["The Results", "What I Value", "On My Own Time"]) expect(bare).not.toContain(t);
  });
  test("a year that missed quota makes no claim about passing it", () => { const y = snapshot({ ...s, profile: { ...s.profile!, portfolio: { ...words, quota: { year: "2025", percent: 80 } } }, past: past.filter((d) => d.on < "2026") }, undefined, o, "2026-12-30"), h = renderToStaticMarkup(<PortfolioPage p={y} />); expect(h).not.toContain("more than my"); expect(h).toContain("I closed $1.60M."); });
  test("no quota year, or no wins in it, leaves the results off", () => { expect(results(s, { quota: null })).toBeNull(); expect(results(s, { quota: { year: "2020", percent: 100 } })).toBeNull(); });
});

describe("the customer list", () => {
  const words = Words.parse({ role: "", hook: "", about: "", quota: null, claims: [], extra: null, before: "", note: "", values: [] });
  const won = (name: string, on: string | null, size: number) => ({ id: `${name}${on}`, name, product: "SECRET-product", size, on, learned: "SECRET", pov: null, type: null, years: 3, annual: 1, uplift: 30, updated_at: "" });
  const past = [won("The payments company", "2024-05-01", 904321), won("the Payments company ", "2025-03-01", 100000), won("The retailer", "2025-11-01", 1887000), won("The bookshop", "2026-02-01", 50000), won("The undated museum", null, 9000000)];
  const described = [{ name: "the payments company", industry: "Payments", fortune: 500 as const, revenue: "$1B to $10B" }, { name: "the retailer", industry: "Retail", fortune: 100 as const, revenue: "Over $50B" }, { name: "the lost airline", industry: "Transportation and utilities", fortune: null, revenue: null }];
  const s = { ...state, deals: [], past, lost: [{ id: "l", name: "The lost airline", product: "", on: "2026-01-01", lost_reason: null, learned: null, pov: null, updated_at: "" }], described, profile: { ...state.profile!, portfolio: words } } as State, o = { years: true, deals: true, quotes: false, projects: [] };
  const x = snapshot(s, undefined, { ...o, customers: true }, "2026-12-30"), html = renderToStaticMarkup(<PortfolioPage p={x} />);
  test("wins are grouped by industry, and a Fortune 100 customer counts as Fortune 500", () => {
    expect(x.customers!.rows).toEqual([{ industry: "Retail", customers: 1, deals: 1, fortune: 1, largest: 1887000, total: 1887000 }, { industry: "Payments", customers: 1, deals: 2, fortune: 1, largest: 904321, total: 1004321 }, { industry: "Other industries", customers: 1, deals: 1, fortune: 0, largest: 50000, total: 50000 }]);
    expect(x.customers!.all).toEqual({ customers: 3, deals: 4, fortune: 2, largest: 1887000, total: 2941321 });
    for (const t of ["2 of my 3 customers are in the Fortune 500.", "Fortune 100 retailer", "Over $50B revenue", "Fortune 500 payments company", "$904K", "$1.89M", "$2.94M", "Bookshop"]) expect(html).toContain(t);
  });
  test("no product, undated deal or lost deal is in the copy or the page", () => { expect(JSON.stringify(x) + html).not.toMatch(/SECRET|uplift|undated|airline/i); });
  test("it's off unless you add it, and comes right before your values", () => {
    expect(snapshot(s, undefined, o, "2026-12-30").customers).toBeUndefined();
    const y = renderToStaticMarkup(<PortfolioPage p={{ ...x, brief: { ...x.brief!, values: [{ name: "V", text: "" }] } }} />), at = ["The Customer List", "Largest Deals", "What I Value"].map((t) => y.indexOf(t)); expect(at[0]).toBeGreaterThan(0); expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  test("the Fortune rank goes in front, and initials keep their capitals", () => {
    expect([says("The payments company", { fortune: 500 }), says("IT services company", { fortune: 100 }), says("advertising technology company")]).toEqual(["Fortune 500 payments company", "Fortune 100 IT services company", "Advertising technology company"]);
    expect(detailOf(s, " THE PAYMENTS COMPANY ")?.industry).toBe("Payments"); expect(unsorted(s)).toEqual(["The bookshop"]); expect(customerList({ deals: [], past: [], described: [] })).toBeNull();
  });
});
