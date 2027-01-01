import { expect, test } from "vitest";
import { counted, rateFor } from "../src/deals/logic.ts";
import { settle } from "../src/deals/Uplift.tsx";

const rates = [{ year: 2026, years: 3, pct: 25 }, { year: 2028, years: 3, pct: 40 }];
test("a rate belongs to its own year and is never borrowed", () => {
  expect(rateFor(rates, "2026-12-31", 3)).toBe(25); expect(rateFor(rates, "2027-01-01", 3)).toBeNull();
  expect(rateFor(rates, "2026-12-31", 2)).toBeNull(); expect(rateFor(rates, "2026-12-31", 1)).toBeNull(); expect(rateFor(rates, null, 3)).toBeNull();
});
test("the uplift rounds to the dollar", () => { expect(counted(1000.77, 30)).toBe(1301); expect(counted(1005, 30)).toBe(1307); expect(counted(200000, 12.5)).toBe(225000); expect(counted(5, 0)).toBe(5); });
test("what each win starts with", () => {
  const fresh = { years: null, on: "2026-03-01", uplift: null }, now = { years: 3, on: "2026-03-01", tracked: true };
  expect(settle(fresh, now, 25, undefined)).toEqual({ choice: "add", uplift: { pct: 25, included: false } });
  expect(settle(fresh, { ...now, tracked: false }, 25, undefined).uplift).toBeNull(); // an older deal is never raised without you
  expect(settle(fresh, { ...now, tracked: false }, 25, "in").uplift).toEqual({ pct: 25, included: true });
  expect(settle(fresh, now, null, "add").uplift).toBeNull();
  expect(settle(fresh, { ...now, years: 1 }, 25, "add").uplift).toBeNull();
});
test("a settled deal keeps its percentage when the rate changes", () => {
  const was = { years: 3, on: "2026-03-01", uplift: 25 }, now = { years: 3, on: "2026-04-01", tracked: true };
  expect(settle(was, now, 40, undefined)).toEqual({ choice: "keep", uplift: { pct: 25, included: false } });
  expect(settle(was, now, null, undefined).uplift?.pct).toBe(25); expect(settle(was, now, 40, "add").uplift?.pct).toBe(40);
  expect(settle(was, { ...now, on: "2027-01-05" }, null, "keep").uplift).toBeNull(); // another year is another plan
  expect(settle({ ...was, uplift: 0 }, now, 40, undefined).choice).toBe("none");
});
