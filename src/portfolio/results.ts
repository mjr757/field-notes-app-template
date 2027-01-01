import type { State } from "../data.ts";
import { allWins, averageSize, povResults, usd } from "../deals/logic.ts";
import type { Words } from "./words.ts";

export interface Line { year: string; points: { on: string; total: number }[] }
/** Totals only. It never holds a customer, a product or one deal's size. */
export interface Results {
  year: string; percent: number; closed: number; quota: number; lines: Line[];
  /** Without renewals, like the dashboard. `noRenewals` means at least one was left out, and a footnote says so. */
  average: { now: number; before: number | null; noRenewals?: boolean } | null;
  sizes: { label: string; count: number; total: number }[]; wins: number; from: string; to: string;
  /** The year after the quota year, once it has a win. Its numbers lead the page. Pages shared before then have none. */
  latest?: { year: string; closed: number; wins: number; average: number; noRenewals?: boolean; pov: { won: number; ran: number } | null };
}
const SIZES: [string, number][] = [["$1M or more", 1e6], ["$500K to $1M", 5e5], ["$250K to $500K", 25e4], ["$100K to $250K", 1e5], ["Under $100K", 0]];
/** The two biggest groups stand out in the chart. */
export const BIG = 2;
const sum = (l: { size: number }[]) => l.reduce((n, d) => n + d.size, 0);

/** The first day a running total passed an amount. */
export const passed = (l: Line, amount: number) => l.points.find((p) => p.total > amount)?.on ?? null;

export function results(s: Pick<State, "deals" | "past" | "lost">, w: Pick<Words, "quota">): Results | null {
  const won = allWins(s.deals, s.past).filter((d) => d.on).sort((a, b) => a.on.localeCompare(b.on)), q = w.quota;
  if (!q) return null;
  const of = (y: string) => won.filter((d) => d.on.startsWith(y)), mine = of(q.year);
  if (!mine.length) return null;
  const line = (y: string): Line => { let total = 0; const at = new Map<string, number>(); for (const d of of(y)) at.set(d.on, (total += d.size)); return { year: y, points: [...at].map(([on, t]) => ({ on, total: t })) }; };
  const next = String(Number(q.year) + 1), prior = String(Number(q.year) - 1), after = of(next), povs = povResults(s, `${next}-01-01`, `${next}-12-31`), ran = povs.won.length + povs.lost.length, now = Math.round(averageSize(mine)), last = of(prior), closed = sum(mine);
  let above = Infinity;
  const sizes = SIZES.map(([label, least]) => { const l = won.filter((d) => d.size >= least && d.size < above); above = least; return { label, count: l.length, total: sum(l) }; });
  return {
    year: q.year, percent: q.percent, closed, quota: Math.round(closed / (q.percent / 100)), lines: [prior, q.year, next].map(line).filter((l) => l.points.length),
    average: now ? { now, before: Math.round(averageSize(last)) || null, ...([...mine, ...last].some((d) => d.type === "renewal") && { noRenewals: true }) } : null,
    sizes, wins: won.length, from: won[0].on, to: won.at(-1)!.on,
    ...(after.length && { latest: { year: next, closed: sum(after), wins: after.length, average: Math.round(averageSize(after)), ...(after.some((d) => d.type === "renewal") && { noRenewals: true }), pov: ran ? { won: povs.won.length, ran } : null } }),
  };
}
export const usd1 = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : usd(n));
/** How far past quota the owner finished. */
export const over = (r: Results) => usd1(r.closed - r.quota);
