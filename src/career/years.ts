import type { YearResult } from "../data.ts";

const VALUE = "(?:\\$\\s?[\\d.,]*\\d\\s?(?:[KMB]|thousand|million|billion)?\\+?|\\d[\\d,.]*\\s?%\\+?)", YEAR = "((?:(?:[12]H|H[12]|Q[1-4]|FY)\\s*)?)((?:19|20)\\d{2})((?:\\s*YTD)?)";
const PART = new RegExp(`(${VALUE})(\\s+[A-Za-z][A-Za-z ]{0,30}?)?\\s+(?:in|for|during)\\s+${YEAR}(?:\\s*\\(([^)]{1,120})\\))?`, "gi");
const HALF: Record<string, string> = { "1h": "first half", h1: "first half", "2h": "second half", h2: "second half" };
/**
 * Splits a line that lists results for several years, such as "$2M in 2026 YTD (110% of quota), $1M in 2025 (105% of quota)".
 * Returns nothing unless at least two different years are clearly there, so ordinary sentences are left alone.
 */
export function splitYears(text: string): { short: string; by_year: YearResult[] } | null {
  const found = [...text.matchAll(PART)];
  if (new Set(found.map((m) => m[4])).size < 2) return null;
  const by_year = found.map((m) => ({ year: m[4], value: m[1].replace(/\s+/g, ""), note: [m[5].trim() ? "so far" : HALF[m[3].trim().toLowerCase()] ?? m[3].trim(), m[2]?.trim() ?? "", m[6]?.trim() ?? ""].filter(Boolean).join(", ").slice(0, 120) })).sort((a, b) => b.year.localeCompare(a.year));
  const head = text.slice(0, found[0].index).replace(/[\s:,;–—-]+$/, ""), tail = text.slice(found.at(-1)!.index + found.at(-1)![0].length).replace(/^[\s,;]+/, "").replace(/[.\s]+$/, "");
  return { short: [head, tail].filter(Boolean).join(" ").slice(0, 300), by_year };
}
/** How a bullet reads on Career: its short version when results are listed by year, otherwise exactly as written. */
export const reads = (a: { title: string; short: string | null; by_year: YearResult[] }) => (a.by_year.length && a.short ? a.short : a.title);
