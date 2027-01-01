import { describe, expect, test } from "vitest";
import { placeFlags, scale, yearMarks, type TimelineRole } from "../src/career/Timeline.tsx";
import { headline, looseEnds, mentioned, monday, sunday, type Note, type Person } from "../src/data.ts";
import { numberIn, readResume, sameJob } from "../src/setup/resume.ts";

const person = (name: string): Person => ({ id: name, name, relationship: null, left_off: false, updated_at: "" });
const note = (raw_text: string): Note => ({ id: "1", entry_date: "2026-12-01", raw_text, hidden_at: null });
const names = (t: string, ...p: string[]) => mentioned(t, p.map(person)).map((x) => x.name);

describe("journal", () => {
  test("finds people by first or full name, and nothing inside other words", () => {
    expect(names("Helped Dana, then Omar's call.", "Dana Ruiz", "Omar Haddad", "Priya Shah")).toEqual(["Dana Ruiz", "Omar Haddad"]);
    expect(names("The Danish team used Jupyter", "Dan Lee", "Jo Kim")).toEqual([]);
    expect(names("José and Zoë joined", "José Díaz", "Zo Park", "Zoë Lund")).toEqual(["José Díaz", "Zoë Lund"]);
    expect(names("a (odd) name", "C++ (x)")).toEqual([]);
  });
  test("a first name two people share needs the full name", () => {
    expect(names("Met Sam today", "Sam Lee", "Sam Roy")).toEqual([]);
    expect(names("Met Sam Roy today", "Sam Lee", "Sam Roy")).toEqual(["Sam Roy"]);
  });
  test("loose ends", () => expect(looseEnds("- Need to send the scope.\nWe needed to wait\nFollow up with Dana\nremember to rest")).toEqual(["send the scope", "with Dana", "rest"]));
  test("headline uses the first sentence and leaves decimals alone", () => {
    expect(headline(note("- Saved $1.2M today. Then lunch."))).toBe("Saved $1.2M today");
    expect(headline(note("x".repeat(200))).length).toBeLessThanOrEqual(91);
  });
  test("weeks start on Monday, across a year end", () => { expect(monday("2027-01-01")).toBe("2026-12-28"); expect(monday("2026-12-27")).toBe("2026-12-21"); expect(monday("2026-12-21")).toBe("2026-12-21"); });
  test("calendars start on Sunday, across a year end", () => { expect(sunday("2027-01-01")).toBe("2026-12-27"); expect(sunday("2026-12-27")).toBe("2026-12-27"); expect(sunday("2026-12-26")).toBe("2026-12-20"); });
});

describe("resume", () => {
  const T = "2026-12-22";
  test("one line per job", () => {
    const r = readResume("Sam Carter\nSolutions Architect, Orchard Software, Mar 2023 to Present\n- Cut trials from 6 weeks to 9 days\n- Wrote the guide\nAnalyst | Cedar Health | 06/2017 – 12/2019\n• Closed 30 tickets a day", T).roles;
    expect(r.map((x) => [x.title, x.company, x.start, x.end])).toEqual([["Analyst", "Cedar Health", "2017-06-01", "2019-12-31"], ["Solutions Architect", "Orchard Software", "2023-03-01", null]]);
    expect(r[1].items.map((x) => x.number)).toEqual(["6 weeks → 9 days", ""]);
  });
  test("dates on their own line, and years only", () => {
    const [r] = readResume("Engineer at Brightline Networks\n2020 - 2023\n- Moved 140 stores", T).roles;
    expect([r.title, r.company, r.start, r.end]).toEqual(["Engineer", "Brightline Networks", "2020-01-01", "2023-12-31"]);
  });
  test("ignores backwards or future jobs, and plain text", () => { expect(readResume("A, B, 2023 to 2020\nC, D, 2030 to Present", T).roles).toEqual([]); expect(readResume("hello", T).roles).toEqual([]); });
  const LAYOUTS: Record<string, string> = {
    "bullets lost in copying": `Sam Carter
City, ST | sam@example.com
Professional Experience
Senior Engineer, Orchard Software, Mar 2023 – Present
Cut trial time from 6 weeks to 9 days for new customers
Trained 5 new architects and wrote the course they use,
which is now standard in two regions
Support Analyst, Cedar Health, Jun 2017 – Feb 2023
Closed 30 tickets a day at a 96% satisfaction rate
Education
B.A. History, Example University
Skills
SQL, Python, public speaking`,
    "Word symbols, company above its titles": `Sam Carter
EXPERIENCE
Orchard Software
Senior Engineer\tMar 2023 - Present
\uf0b7 Cut trial time from 6 weeks to 9 days for new customers
\uf0b7 Trained 5 new architects and wrote the course they use, which is now standard in two regions
Support Analyst\tJun 2017 - Feb 2023
o Closed 30 tickets a day at a 96% satisfaction rate
EDUCATION
B.A. History, Example University`,
    "title line, then place and dates": `Senior Engineer | Orchard Software
Austin, TX
03/2023 - Present
➢ Cut trial time from 6 weeks to 9 days for new customers
➢ Trained 5 new architects and wrote the course they use, which is now
standard in two regions
Support Analyst | Orchard Software
Austin, TX
06/2017 - 02/2023
➢ Closed 30 tickets a day at a 96% satisfaction rate`,
  };
  test.each(Object.entries(LAYOUTS))("%s", (_, t) => {
    const d = readResume(t, T);
    expect(d.roles.map((r) => [r.title, r.start, r.end, r.items.length])).toEqual([["Support Analyst", "2017-06-01", "2023-02-28", 1], ["Senior Engineer", "2023-03-01", null, 2]]);
    expect(d.roles[1].company).toBe("Orchard Software"); expect(d.roles[1].items[1].text).toMatch(/they use, which is now standard in two regions$/); expect(d.roles[0].items[0].number).toBe("30 tickets");
  });
  test("company and dates first, title on the next line, two jobs at one company", () => {
    const d = readResume(`Samuel T. Carter
Austin, TX • (555) 010-0000 • sam@example.com • linkedin.com/in/example
Experience
Orchard Software, a Bigger Company – Remote May 2023 – Present
Lead Trainer
- Run classes for offices including 3 of Orchard’s 9 busiest branches
- Keep 75%+ of learners through the final session
Course Writer & Help Desk Editor August 2020 – April 2023
- Replaced a 20+ hour/month checklist with a short form in 6 business days.
Cedar Library – Portland, Oregon Metro
Reference Desk Assistant Jan 2017 – July 2020
- Built reading lists that teachers used for planning lessons.
Harbor Museum – Salem, OR
Weekend Ticket Clerk June 2016 – December 2016
Education
B.A. History, Example University, Graduated May 2016
SKILLS
- Teaching: lessons, demos, workshops`, T);
    expect(d.roles.map((r) => [r.title, r.company, r.start, r.end, r.items.length])).toEqual([
      ["Weekend Ticket Clerk", "Harbor Museum", "2016-06-01", "2016-12-31", 0], ["Reference Desk Assistant", "Cedar Library", "2017-01-01", "2020-07-31", 1],
      ["Course Writer & Help Desk Editor", "Orchard Software", "2020-08-01", "2023-04-30", 1], ["Lead Trainer", "Orchard Software", "2023-05-01", null, 2]]);
    expect(d.roles[3].items.map((x) => x.number)).toEqual(["3 of 9", "75%+"]); expect([d.name, d.education]).toEqual(["Samuel T. Carter", "B.A. History, Example University, Graduated May 2016"]); expect(d.unused.some((x) => x.startsWith("Teaching") || x.startsWith("- Teaching"))).toBe(true);
  });
  test("company before title on one line is put the right way round", () => { const [r] = readResume("Orchard Software, Senior Engineer, 2020 - 2023\n- Built a thing for the team", T).roles; expect([r.title, r.company]).toEqual(["Senior Engineer", "Orchard Software"]); });
  test.each(Object.entries(LAYOUTS))("no words are lost without being shown: %s", (_, t) => {
    const words = (x: string) => x.toLowerCase().match(/[\p{L}\p{N}$%]{3,}/gu) ?? [], d = readResume(t, T), kept = new Set(words([d.name, d.education, ...d.unused, ...d.roles.flatMap((r) => [r.title, r.company, ...r.items.map((x) => x.text)])].join(" ")));
    const missing = words(t).filter((w) => !kept.has(w) && !/^(mar|jun|feb|present|20\d\d|experience|professional|education|skills|austin)$/.test(w)); expect(missing).toEqual([]);
  });
  test("name, education and skills go to the right places", () => { const d = readResume(LAYOUTS["bullets lost in copying"], T); expect([d.name, d.education]).toEqual(["Sam Carter", "B.A. History, Example University"]); expect(d.unused).toContain("SQL, Python, public speaking"); });
  test("a job already saved is matched by company and title, or company and starting month", () => {
    const l = [{ id: "1", company: "Orchard Software", title: "Engineer", start_date: "2023-03-01" }], r = (company: string, title: string, start: string) => ({ company, title, start, end: null, items: [] });
    expect([sameJob(r("orchard software", "ENGINEER", "2020-01-01"), l), sameJob(r("Orchard Software", "Other", "2023-03-15"), l), sameJob(r("Orchard Software", "Other", "2021-01-01"), l), sameJob(r("Else", "Engineer", "2023-03-01"), l)]).toEqual(["1", "1", undefined, undefined]);
  });
  test.each([["Led sales for 22 enterprise accounts", "22 enterprise accounts"], ["Saved $1.2M in 2023", "$1.2M"], ["Hired in 2021 to lead", ""], ["Won 3 of 4 trials", "3 of 4"], ["Grew use 40% in a year", "40%"], ["Trained 5 new architects", "5 new architects"], ["Closed 30 tickets a day", "30 tickets"]])("number in: %s", (t, n) => expect(numberIn(t)).toBe(n));
});

describe("the timeline", () => {
  const role = (id: string, start_date: string, end_date: string | null = null): TimelineRole => ({ id, company: id, title: id, start_date, end_date });
  const good = (roles: TimelineRole[]) => {
    const g = scale(roles, 2026.98), at = g.roles.flatMap((r) => [g.at(r.a), g.at(r.b)]);
    expect(at[0]).toBe(0); expect(at.at(-1)).toBeCloseTo(1); g.roles.forEach((r, i) => { expect(g.at(r.b) - g.at(r.a)).toBeGreaterThan(0.3 / roles.length); if (i) expect(r.a).toBe(g.roles[i - 1].b); });
    for (const y of yearMarks(g)) expect(Number.isFinite(y.a) && y.b >= y.a).toBe(true);
    return g;
  };
  test("handles one role, same-day starts, gaps, a future start and thirty jobs", () => {
    good([role("a", "2026-12-20")]); good([role("a", "2020-01-01"), role("b", "2020-01-01"), role("c", "2020-01-01")]);
    good([role("a", "2010-01-01", "2011-01-01"), role("b", "2024-01-01")]); good([role("a", "2027-03-01")]);
    good(Array.from({ length: 30 }, (_, i) => role(`r${i}`, `${1997 + i}-01-01`)));
  });
  test("every marker stays on the line, even with eighty highlights", () => {
    const g = good([role("a", "2020-01-01", "2022-01-01"), role("b", "2022-01-01")]);
    const f = placeFlags(Array.from({ length: 80 }, (_, i) => ({ id: `${i}`, key: `${i}`, role_id: i % 2 ? "a" : "b", title: "", happened_on: i % 3 ? "2026-12-01" : null })), g).map((x) => x.x);
    expect(f).toHaveLength(80); expect(Math.min(...f)).toBeGreaterThanOrEqual(0); expect(Math.max(...f)).toBeLessThan(1); f.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(f[i]));
  });
});
