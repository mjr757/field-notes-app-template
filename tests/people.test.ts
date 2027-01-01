import { describe, expect, test } from "vitest";
import type { Person, Place, Role } from "../src/data.ts";
import { companies, placesOf, placeYears, readYears, sameName, titleOf, titles } from "../src/people/logic.ts";

const role = (company: string, start_date: string, end_date: string | null): Role => ({ id: company + start_date, company, title: "T", start_date, end_date, summary: null, scope: null, grew: null, updated_at: "" });
const person = (name: string, relationship: string | null = null): Person => ({ id: name, name, relationship, left_off: false, updated_at: "" });
const place = (person_id: string, company: string, p: Partial<Place> = {}): Place => ({ id: person_id + company, person_id, company, title: null, from_year: null, to_year: null, still: false, ...p });
const roles = [role("Later", "2024-01-01", null), role("Later", "2022-01-01", "2023-12-31"), role("First", "2018-06-01", "2018-12-31"), role("Middle", "2019-01-01", "2021-12-31")];

describe("people", () => {
  test("companies run oldest first, and two roles at one company are one", () => {
    const all = companies({ roles, people: [person("A")], places: [place("A", " later "), place("A", "Somewhere", { from_year: 2020 })] });
    expect(all.map((c) => [c.name, c.years, c.people.length])).toEqual([["First", "2018", 0], ["Middle", "2019 to 2021", 0], ["Somewhere", "", 1], ["Later", "2022 to now", 1]]);
  });
  test("someone at two companies is one person, newest first", () => {
    const s = { roles, people: [person("A")], places: [place("A", "First", { title: "Analyst" }), place("A", "Later", { title: "Engineer" })] };
    expect(placesOf(s, "A").map((x) => x.company)).toEqual(["Later", "First"]); expect(titleOf(s, s.people[0])).toBe("Engineer");
    expect(titleOf({ ...s, places: [] }, person("A", "My manager"))).toBe("My manager");
  });
  test("only titles you typed are suggested, once each", () => expect(titles([place("A", "X", { title: "Account executive" }), place("B", "X", { title: " account Executive" }), place("C", "X"), place("D", "X", { title: "Analyst" })])).toEqual(["Account executive", "Analyst"]));
  test("the same name is caught whatever its capitals or spaces, but a first name alone isn't", () => {
    const l = [person("Grace Lindholm"), person("Grace Lee")];
    expect(sameName(l, " grace  lindholm ").map((p) => p.name)).toEqual(["Grace Lindholm"]); expect(sameName(l, "Grace")).toEqual([]); expect(sameName(l, " ")).toEqual([]);
  });
  test("years", () => {
    expect(readYears("2020", "now")).toEqual({ from_year: 2020, to_year: null, still: true }); expect(readYears("", "")).toEqual({ from_year: null, to_year: null, still: false });
    for (const [a, b] of [["20", ""], ["2020", "soon"], ["2021", "2020"], ["2099", ""]]) expect(typeof readYears(a, b)).toBe("string");
    expect([place("A", "X", { from_year: 2020, still: true }), place("A", "X", { from_year: 2018, to_year: 2018 }), place("A", "X")].map(placeYears)).toEqual(["2020 to now", "2018", ""]);
  });
});
