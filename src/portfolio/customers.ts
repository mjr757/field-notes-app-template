import type { Described, State } from "../data.ts";
import { allWins, customers as byCustomer } from "../deals/logic.ts";

export const INDUSTRIES = ["Banks and credit unions", "Consumer brands and travel", "Government and nonprofit", "Hardware and chips", "Health systems", "Insurance", "Investing and financial data", "IT and business services", "Manufacturing", "Media and telecom", "Payments", "Retail", "Software", "Transportation and utilities"] as const;
/** Ranges only. Never an exact revenue. */
export const REVENUES = ["Under $1B", "$1B to $10B", "$10B to $50B", "Over $50B"] as const;
export const OTHER = "Other industries";
const TOP = 5;

export interface Row { industry: string; customers: number; deals: number; fortune: number; largest: number; total: number }
/** The customer list on a shared page. It holds descriptions, industries and sizes. */
export interface CustomerList { rows: Row[]; all: Omit<Row, "industry">; top: { what: string; revenue: string; year: string; size: number }[] }

const key = (name: string) => name.trim().toLowerCase();
export const detailOf = (s: Pick<State, "described">, name: string) => s.described.find((d) => d.name === key(name));
/** How one customer reads on the page: "Fortune 500 payments company". Initials such as IT keep their capitals. */
export const says = (name: string, d?: Pick<Described, "fortune">) => { const k = name.trim().replace(/^the /i, ""); return d?.fortune ? `Fortune ${d.fortune} ${/^\p{Lu}(\p{Ll}|\s)/u.test(k) ? k[0].toLowerCase() + k.slice(1) : k}` : k.charAt(0).toUpperCase() + k.slice(1); };
/** Won customers with no industry yet. They count under Other industries. */
export const unsorted = (s: Pick<State, "deals" | "past" | "described">) => byCustomer(allWins(s.deals, s.past)).filter((c) => !detailOf(s, c.name)).map((c) => c.name);

const sum = (l: { size: number }[]) => l.reduce((n, d) => n + d.size, 0);
/** Every win with a close date, by industry, then the five largest. Losses never enter it. */
export function customerList(s: Pick<State, "deals" | "past" | "described">): CustomerList | null {
  const wins = allWins(s.deals, s.past), list = byCustomer(wins).map((c) => ({ ...c, d: detailOf(s, c.name) }));
  if (!list.length) return null;
  const count = (l: typeof list) => { const w = l.flatMap((c) => c.wins); return { customers: l.length, deals: w.length, fortune: l.filter((c) => c.d?.fortune).length, largest: Math.max(...w.map((x) => x.size)), total: sum(w) }; };
  const names = [...new Set(list.map((c) => c.d?.industry ?? OTHER))];
  return {
    rows: names.map((industry) => ({ industry, ...count(list.filter((c) => (c.d?.industry ?? OTHER) === industry)) })).sort((a, b) => Number(a.industry === OTHER) - Number(b.industry === OTHER) || b.total - a.total || a.industry.localeCompare(b.industry)),
    all: count(list),
    top: [...wins].sort((a, b) => b.size - a.size).slice(0, TOP).map((w) => { const d = detailOf(s, w.name); return { what: says(w.name, d), revenue: d?.revenue ?? "", year: w.on.slice(0, 4), size: w.size }; }),
  };
}
