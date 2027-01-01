import type { Accomplishment, Role, YearResult } from "../data.ts";
import type { Flag } from "./Timeline.tsx";
import { reads } from "./years.ts";

/** The calendar years a role touched, oldest first. */
export const roleYears = (r: { start_date: string; end_date: string | null }, today: string) => {
  const a = Number(r.start_date.slice(0, 4)), b = Number((r.end_date ?? today).slice(0, 4));
  return Array.from({ length: Math.max(1, b - a + 1) }, (_, i) => a + i);
};
/** The part of a year the owner held the role. Empty when the year is outside it. */
export function partOf(year: number | string, r: { start_date: string; end_date: string | null }, today: string) {
  const from = [`${year}-01-01`, r.start_date].sort()[1], to = [`${year}-12-31`, r.end_date ?? today].sort()[0];
  return { from, to, empty: from > to };
}
/** A date in the middle of that part, for when only the year is known. */
export function middleOf(year: number, r: { start_date: string; end_date: string | null }, today: string) {
  const { from, to } = partOf(year, r, today);
  return new Date((Date.parse(from) + Math.max(Date.parse(from), Date.parse(to))) / 2).toISOString().slice(0, 10);
}
/** What a flag says until the owner writes their own words. */
export const autoText = (a: Accomplishment, y?: YearResult) => (y ? `${y.value} in ${y.year}${y.note ? `, ${y.note}` : ""}\n${reads(a)}` : reads(a));
/** One flag for each highlight, or one for each year when a highlight lists results by year. The owner's own words, date and hidden years win. */
export function flagsOf(list: Accomplishment[], roles: Role[], today: string): Flag[] {
  return list.flatMap((a): Flag[] => {
    const r = roles.find((x) => x.id === a.role_id);
    if (!a.by_year.length || !r) return [{ id: a.id, key: a.id, role_id: a.role_id, title: a.flag_text || autoText(a), happened_on: a.happened_on, guess: a.date_is_approximate }];
    return a.by_year.flatMap((y, i) => {
      if (y.flag?.hide) return [];
      const p = partOf(y.year, r, today), on = y.flag?.on && y.flag.on >= p.from && y.flag.on <= p.to ? y.flag.on : null; // a date left over from another year or role is ignored
      return [{ id: a.id, key: `${a.id}-${i}`, role_id: a.role_id, title: y.flag?.text || autoText(a, y), happened_on: on ?? middleOf(Number(y.year), r, today), guess: !on }];
    });
  });
}
