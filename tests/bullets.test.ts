import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { placeFlags, scale, Timeline, yearMarks } from "../src/career/Timeline.tsx";
import { flagsOf, middleOf, roleYears } from "../src/career/flags.ts";
import { reads, splitYears } from "../src/career/years.ts";
import type { Accomplishment } from "../src/data.ts";

test("one line covering three years becomes three results, and the sentence still makes sense", () => {
  const r = splitYears("Support savings: $900K+ in 2026 YTD (most on the team), $725.5K net new in 2025 (110% quota), and $300K in 2H 2024 across shops, schools, and clinics.")!;
  expect(r.by_year).toEqual([{ year: "2026", value: "$900K+", note: "so far, most on the team" }, { year: "2025", value: "$725.5K", note: "net new, 110% quota" }, { year: "2024", value: "$300K", note: "second half" }]);
  expect(r.short).toBe("Support savings across shops, schools, and clinics");
});
test("percentages and newest first", () => expect(splitYears("Hit 104% in 2023, 120% in 2024")!.by_year.map((x) => [x.year, x.value])).toEqual([["2024", "120%"], ["2023", "104%"]]));
test.each(["Saved $2M in 2024", "Cut 40 hours to 10 days", "Led 3 deals over $1M and a sale worth $15M", "Grew sales 20% in 2024 and kept 95% in 2024", ""])("left alone: %s", (t) => expect(splitYears(t)).toBeNull());
test("reads as written unless it has a short version and yearly results", () => {
  expect(reads({ title: "Full", short: "Short", by_year: [] })).toBe("Full"); expect(reads({ title: "Full", short: null, by_year: [{ year: "2024", value: "1", note: "" }] })).toBe("Full"); expect(reads({ title: "Full", short: "Short", by_year: [{ year: "2024", value: "1", note: "" }] })).toBe("Short");
});

const role = (id: string, start_date: string, end_date: string | null) => ({ id, company: "C", title: "T", start_date, end_date, summary: null, scope: null, grew: null, updated_at: "" });
const roles = [role("now", "2023-02-01", null), role("b", "2020-05-01", "2023-01-31"), role("a", "2016-07-01", "2020-04-30")], day = "2026-12-23";
const starred = (p: object) => ({ id: "x", role_id: "now", title: "Quota", short: null, by_year: [], happened_on: null, ...p }) as unknown as Accomplishment;
test("a highlight with three yearly results gets three markers, each above its own year", () => {
  const list = [starred({ by_year: ["2026", "2025", "2024"].map((year) => ({ year, value: `$${year}`, note: "" })) })], f = flagsOf(list, roles, day), g = scale(roles, 2026.98), marks = yearMarks(g);
  expect(f.map((x) => x.id)).toEqual(["x", "x", "x"]); expect(new Set(f.map((x) => x.key)).size).toBe(3); expect(f.map((x) => x.happened_on!.slice(0, 4))).toEqual(["2026", "2025", "2024"]);
  expect(f[2].happened_on! >= "2024-01-01").toBe(true);
  for (const { f: one, x } of placeFlags(f, g)) { const m = marks.find((y) => String(y.year) === one.happened_on!.slice(0, 4))!; expect(x).toBeGreaterThanOrEqual(m.a); expect(x).toBeLessThan(m.b); }
});
test("a highlight with no year gets one marker that says so", () => expect(flagsOf([starred({})], roles, day)).toMatchObject([{ key: "x", happened_on: null }]));
test("your own words, date and hidden years win over the automatic ones", () => {
  const years = (flag: object) => [starred({ by_year: [{ year: "2025", value: "$2M", note: "", flag }, { year: "2024", value: "$1M", note: "" }] })];
  expect(flagsOf(years({ text: "Best year", on: "2025-11-03" }), roles, day)[0]).toMatchObject({ title: "Best year", happened_on: "2025-11-03", guess: false });
  expect(flagsOf(years({ hide: true }), roles, day).map((f) => f.key)).toEqual(["x-1"]);
  for (const on of ["2024-06-01", "2026-06-01"]) expect(flagsOf(years({ on }), roles, day)[0]).toMatchObject({ happened_on: middleOf(2025, roles[0], day), guess: true }); // left over from another year
  expect(flagsOf([starred({ flag_text: "Mine" })], roles, day)[0].title).toBe("Mine"); expect(flagsOf([starred({ flag_text: null })], roles, day)[0].title).toBe("Quota");
});
test("the years line up with the roles above them", () => {
  const g = scale(roles, 2026.98), m = yearMarks(g); expect(m.map((y) => y.year)).toEqual([2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  m.forEach((y, i) => { expect(y.b).toBeGreaterThan(y.a); if (i) expect(y.a).toBeCloseTo(m[i - 1].b); }); expect(m[0].a).toBe(0); expect(m.at(-1)!.b).toBeCloseTo(1);
  const at = g.at(g.roles[1].a), y20 = m.find((y) => y.year === 2020)!; expect(at).toBeGreaterThan(y20.a); expect(at).toBeLessThan(y20.b);
});
test("choosing a year keeps the date inside the role", () => {
  expect(roleYears(roles[1], day)).toEqual([2020, 2021, 2022, 2023]); expect(roleYears(roles[0], day)).toEqual([2023, 2024, 2025, 2026]); expect(roleYears(role("s", "2024-02-01", "2024-05-01"), day)).toEqual([2024]);
  for (const y of roleYears(roles[1], day)) { const d = middleOf(y, roles[1], day); expect(d >= "2020-05-01" && d <= "2023-01-31" && d.startsWith(String(y))).toBe(true); }
});
test("without handlers it's a still picture, so a shared page needs no script", () => {
  const list = [starred({ by_year: ["2026", "2025", "2024"].map((year) => ({ year, value: `$${year}`, note: "" })) })], look = { roles, flags: flagsOf(list, roles, day), now: 2026.98 };
  const still = renderToStaticMarkup(createElement(Timeline, look)), live = renderToStaticMarkup(createElement(Timeline, { ...look, onRole: () => {}, onFlag: () => {} }));
  expect(still).not.toContain("<button"); expect(still.match(/class="tl-dot /g)).toHaveLength(3); expect(live.match(/<button/g)).toHaveLength(6);
});
