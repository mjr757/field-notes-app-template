import { RATES_FROM } from "../brand.ts";
import { addDays, type Deal, type Loss, type Past, type Stage, type State, type Uplift } from "../data.ts";

export const STAGES: [Stage, string][] = [["first_meeting", "First meeting"], ["demo", "Demo"], ["workshop", "Workshop"], ["value_assessment", "Value assessment"], ["pov_start", "POV started"], ["pov_end", "POV finished"], ["technical_validation", "Technical validation complete"], ["won", "Won"], ["lost", "Lost"]];
export const stageName = (s: Stage) => STAGES.find(([k]) => k === s)![1];
/** Customers are described, never named. Shown under every box that asks for one. */
export const DESCRIBE = "Such as “Regional bank”. Never a company name. Add a detail to tell two alike apart.";
export const NAMED = "That looks like a company name. Describe the customer instead, such as “Regional bank”.";
/** Catches the obvious ones, such as "Example Foods, Inc." Nothing can catch them all. */
export const looksNamed = (t: string) => /(?:^|[\s,])(?:inc|incorporated|corp|corporation|llc|llp|ltd|limited|plc|gmbh)\.?$/i.test(t.trim());

/** The four stages. The dated steps sit inside them. */
export const GROUPS = ["Discovery and demo", "POV or workshop", "Technical validation complete", "Closed"];
export const groupOf = (s: Stage) => (s === "first_meeting" || s === "demo" ? 0 : s === "technical_validation" ? 2 : s === "won" || s === "lost" ? 3 : 1);
/** The furthest stage reached. A late workshop doesn't send a deal back. */
export const reached = (steps: Deal["steps"]) => Math.max(...steps.map((x) => groupOf(x.stage)));
/** Where a deal stands, in the owner's stage names. */
export const standing = (d: Deal) => (d.outcome === "open" ? GROUPS[reached(d.steps)] : `Closed ${d.outcome}`);
/** Four weeks after a demo with nothing since, ask whether they've been heard from. An answer moves the date. */
export const askNow = (d: Deal, today: string) => d.outcome === "open" && reached(d.steps) === 0 && has(d, "demo") && today >= (d.ask_again_on ?? addDays(last(d).on, 28));
export const TYPES: [Deal["type"], string][] = [["new_logo", "New customer"], ["expansion", "Expansion"], ["renewal", "Renewal"], ["cross_sell", "Cross-sell"]];
/** Contract lengths the owner can pick, in years. 1 and 3 are the most common, then 2 and 5. */
export const TERMS = [1, 2, 3, 4, 5];
/** The contract length on a deal's own page. Nothing until the owner says. */
export const termSays = (years: number | null) => (years ? `${years}-year contract. ` : "");
/** The uplift for a contract length in the year of a date. Null when that year has no rate: nothing is borrowed from another year. */
export const rateFor = (rates: Uplift[], on: string | null, years: number | null) => (on && years && years > 1 ? rates.find((r) => r.year === Number(on.slice(0, 4)) && r.years === years)?.pct ?? null : null);
/** What one year's amount counts as with an uplift, to the dollar, the same way the database rounds it. */
export const counted = (annual: number, pct: number) => Math.round((Math.round(annual * 100) * (1000 + Math.round(pct * 10))) / 100000);
/** What an open deal would count as if it closed on a date. */
export const ifWon = (d: Deal, rates: Uplift[], on: string) => counted(d.size, rateFor(rates, on, d.years) ?? 0);
/** How a multi-year win's amount is made up, on its own page. */
export const upliftSays = (d: { annual: number | null; uplift: number | null }) => (d.annual !== null && d.uplift ? `${full(Math.round(d.annual))} a year plus ${d.uplift}% uplift. ` : "");
export const typeName = (t: Deal["type"]) => TYPES.find(([k]) => k === t)?.[1] ?? "Other";
/** The short form, for cards, charts and totals. */
export const usd = (n: number) => (n >= 999500 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${n}`);
/** Every dollar, for a deal's own page. */
export const full = (n: number) => `$${commas(n)}`;
export const commas = (n: number) => n.toLocaleString("en-US");
/** A typed amount as a number, or 0 when it isn't a whole one. */
export const amount = (t: string) => { const plain = t.replace(/[$,\s]/g, ""); return /^\d+$/.test(plain) ? Number(plain) : 0; };
/** Adds the commas to a whole number. Anything else, such as 1.2M, is left as typed so the form can refuse it instead of guessing. */
export const withCommas = (t: string) => { const plain = t.replace(/[$,\s]/g, ""); return /^\d+$/.test(plain) ? commas(Number(plain)) : plain && t; };
/** Amounts are kept as typed. This rounding is only used to spot a past deal
    the owner already has: to the nearest $10K, but never up into the next $100K. */
export const rounded = (n: number) => (n >= 1e4 ? Math.min(Math.round(n / 1e4), Math.floor(n / 1e5) * 10 + 9) * 1e4 : Math.round(n));
export const last = (d: Deal) => d.steps.at(-1)!;
export const has = (d: Deal, s: Stage) => d.steps.some((x) => x.stage === s);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
/** The day a deal began: the start date the owner gave it, or its first step. */
export const begin = (d: Deal) => d.start ?? d.steps[0].on;
/** Deal length runs from the start date to the close date. A closed deal with one step and no start date has no known length. */
export const startOf = (d: Deal) => (d.start || d.outcome === "open" || d.steps.length > 1 ? begin(d) : null);
export const MONTH = 365.25 / 12;
export const inMonths = (days: number) => { const n = (days / MONTH).toFixed(1).replace(/\.0$/, ""); return `${n} month${n === "1" ? "" : "s"}`; };
export const closedOn = (d: Deal) => (d.outcome === "open" ? null : last(d).on);
export const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const spell = (n: number) => NUMBERS[n] ?? String(n);
export const plain = (name: string) => name.replace(/^the /i, "");

export type Period = "Year" | "Q1" | "Q2" | "Q3" | "Q4";
export function range(year: number, p: Period) {
  const q = p === "Year" ? 0 : Number(p[1]) - 1, two = (n: number) => String(n).padStart(2, "0");
  if (p === "Year") return { from: `${year}-01-01`, to: `${year}-12-31` };
  return { from: `${year}-${two(q * 3 + 1)}-01`, to: `${year}-${two(q * 3 + 3)}-${q === 0 || q === 3 ? 31 : 30}` };
}
export const povDays = (d: Deal) => daysBetween(d.steps.find((x) => x.stage === "pov_start")!.on, d.steps.find((x) => x.stage === "pov_end")!.on);
/** Splits deals into yes, no and still undecided. Undecided ones stay out of the count. */
const split = (l: Deal[], yes: (d: Deal) => boolean) => ({ yes: l.filter(yes), waiting: l.filter((d) => !yes(d) && d.outcome === "open"), no: l.filter((d) => !yes(d) && d.outcome !== "open") });
/** Everything the dashboard shows for one period, or for every year when the year is null. Closed deals count in the period they closed. Past deals add to the total only: they have no steps, so nothing here about how a deal moved can use them. `winRate` counts them. */
export function numbers(deals: Deal[], year: number | null, p: Period, target: number | null, today: string, before: Past[] = []) {
  const starts = [today, ...deals.flatMap((d) => [d.steps[0].on, last(d).on]), ...before.flatMap((d) => d.on ?? [])].sort();
  const { from, to } = year === null ? { from: `${starts[0].slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` } : range(year, p), inside = (s: string) => s >= from && s <= to;
  const closed = deals.filter((d) => d.outcome !== "open" && inside(closedOn(d)!)), won = closed.filter((d) => d.outcome === "won").sort((a, b) => closedOn(a)!.localeCompare(closedOn(b)!));
  const open = today <= to ? deals.filter((d) => d.outcome === "open" && begin(d) <= to) : [];
  const past = before.filter((d) => d.on && inside(d.on)), signed = [...won.map((d) => ({ d, on: closedOn(d)!, t: "deal" as const })), ...past.map((d) => ({ d, on: d.on!, t: "past" as const }))].sort((a, b) => a.on.localeCompare(b.on));
  const total = signed.reduce((s, x) => s + x.d.size, 0), goal = target === null ? null : p === "Year" ? target : target / 4;
  // A deal with only one recorded step has no known length, so it's left out of the average.
  const timed = won.filter((d) => d.steps.length > 1).map((d) => ({ d, days: daysBetween(begin(d), last(d).on) }));
  const pool = [...closed, ...open], average = timed.length ? Math.round(timed.reduce((s, x) => s + x.days, 0) / timed.length) : null;
  // Any days between the start date and the first step belong to the first stage.
  // The days before each step belong to the furthest stage reached by then. Rounding goes to the longest, so the parts add up to the average.
  const spent = [0, 1, 2].map((g) => (timed.length ? Math.round(timed.reduce((s, { d }) => s + (g ? 0 : daysBetween(begin(d), d.steps[0].on)) + d.steps.slice(1).reduce((t, x, i) => t + (reached(d.steps.slice(0, i + 1)) === g ? daysBetween(d.steps[i].on, x.on) : 0), 0), 0) / timed.length) : 0));
  if (average !== null) spent[spent.indexOf(Math.max(...spent))] += average - spent.reduce((a, b) => a + b, 0);
  return {
    from, to, closed, won, past, signed, open, total, goal, pool, timed,
    average, spent,
    demo: split(pool.filter((d) => has(d, "demo")), (d) => d.outcome === "won" || d.steps.some((x) => groupOf(x.stage) === 1 || groupOf(x.stage) === 2)),
    pov: split(pool.filter((d) => has(d, "pov_start") || has(d, "pov_end")), (d) => d.outcome === "won"),
    finished: pool.filter((d) => has(d, "pov_start") && has(d, "pov_end")),
  };
}
/** Months from the start of `first`'s month to a date, with the day as a fraction. */
export const monthsInto = (first: string, on: string) => (Number(on.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(on.slice(5, 7)) - Number(first.slice(5, 7)) + (Number(on.slice(8, 10)) - 1) / 31;
/** The months a chart covers. Up to a year is shown whole. Anything longer is trimmed to the months that hold a deal. */
export function monthSpan(from: string, to: string, dates: string[]) {
  const whole = Math.floor(monthsInto(from, to)) + 1, sorted = [...dates].sort(), first = whole > 12 && sorted.length ? sorted[0] : from, end = whole > 12 && sorted.length ? sorted.at(-1)! : to;
  return { first: `${first.slice(0, 7)}-01`, months: Math.floor(monthsInto(`${first.slice(0, 7)}-01`, end)) + 1 };
}
/** $50K steps, squeezed closer together when a deal is big. They only widen past $2.5M. */
export function sizeSteps(sizes: number[]) {
  const most = Math.max(1, ...sizes), step = [5e4, 1e5, 25e4, 5e5, 1e6, 5e6, 1e7].find((v) => most / v < 50) ?? 1e8, rows = Math.floor(most / step) + 1;
  return { step, rows, row: Math.max(12, Math.min(36, Math.floor(620 / rows))) };
}
/** Size bands $100K wide, and one for everything from $1M. The owner tracks deal sizes by these colors. */
export const band = (size: number) => Math.min(10, Math.floor(size / 1e5));
export const bandName = (b: number) => (b === 0 ? "Under $100K" : b === 10 ? "$1M and up" : `$${b}00K to $${b}99K`);
/** The owner's reasons a deal was lost. */
export const QUIET = "No decision, went quiet";
export const REASONS = ["Kept existing solution", "Homegrown solution", "Lost to a competitor", "Budget or price", "No champion or buyer", QUIET, "Timing or priorities changed", "Unknown"];
export const NO_REASON = "No reason yet";
/** A closed deal, won or lost, with no contract value. */
export interface Shut { id: string; t: "deal" | "past" | "lost"; name: string; product: string; on: string; won: boolean; reason: string; story: string | null; /** Whether there was a POV. Null until the owner says. */ pov: boolean | null }
/** Every deal that closed between two dates, oldest first. A past deal with no date can't be placed. */
export const closedDeals = (s: { deals: Deal[]; past: Past[]; lost: Loss[] }, from: string, to: string): Shut[] => [
  ...s.deals.filter((d) => d.outcome !== "open").map((d) => ({ id: d.id, t: "deal" as const, name: d.name, product: d.product, on: closedOn(d)!, won: d.outcome === "won", reason: d.lost_reason ?? NO_REASON, story: d.learned, pov: has(d, "pov_start") || has(d, "pov_end") })),
  ...s.past.flatMap((d) => (d.on ? [{ id: d.id, t: "past" as const, name: d.name, product: d.product, on: d.on, won: true, reason: "", story: d.learned, pov: d.pov }] : [])),
  ...s.lost.map((d) => ({ id: d.id, t: "lost" as const, name: d.name, product: d.product, on: d.on, won: false, reason: d.lost_reason ?? NO_REASON, story: d.learned, pov: d.pov })),
].filter((d) => d.on >= from && d.on <= to).sort((a, b) => a.on.localeCompare(b.on) || a.name.localeCompare(b.name));
export { RATES_FROM };
/** Wins out of every closed deal, past or tracked. A past deal counts in the owner's win rate like any other. */
export function winRate(s: { deals: Deal[]; past: Past[]; lost: Loss[] }, from: string, to: string) {
  const list = closedDeals(s, from > RATES_FROM ? from : RATES_FROM, to);
  return { won: list.filter((d) => d.won).length, closed: list.length };
}
/** POVs that were won or lost, by the owner's rule: a deal with no POV doesn't count either way. Newest first. */
export function povResults(s: { deals: Deal[]; past: Past[]; lost: Loss[] }, from: string, to: string) {
  const list = closedDeals(s, from > RATES_FROM ? from : RATES_FROM, to).reverse(), ran = list.filter((d) => d.pov);
  return { won: ran.filter((d) => d.won), lost: ran.filter((d) => !d.won), unsaid: list.filter((d) => d.pov === null).length };
}
/** What a deal's own page says about its POV. */
export const povSays = (pov: boolean | null, on: string | null, won: boolean) => (pov === null ? "" : !pov ? " There was no POV." : on && on >= RATES_FROM ? ` It had a POV, so it counts as a POV ${won ? "success" : "loss"}.` : " It had a POV.");
/** Losses by reason, the most common first. Unknown and missing reasons come last. */
export function byReason(list: Shut[]): [string, Shut[]][] {
  const by = new Map<string, Shut[]>(), late = (r: string) => Number(r === "Unknown") + 2 * Number(r === NO_REASON);
  for (const d of [...list].reverse()) if (!d.won) by.set(d.reason, [...(by.get(d.reason) ?? []), d]);
  return [...by].sort(([a, x], [b, y]) => late(a) - late(b) || y.length - x.length || a.localeCompare(b));
}
type Sized = { size: number; type: Deal["type"] | null };
/** The average size of the wins given, in dollars. Renewals stay out. So does a win with no amount. A past win with no type yet counts. */
export const averageSize = (wins: Sized[]) => { const l = wins.filter((w) => w.type !== "renewal" && w.size).map((w) => w.size); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
/** Says so when a renewal was left out, so the average never looks like it covers every win. */
export const averageName = (wins: Sized[]) => `Average deal size${wins.some((w) => w.type === "renewal") ? " without renewals" : ""}`;
export interface Win { id: string; name: string; size: number; type: Deal["type"] | null; on: string; t: "deal" | "past" }
/** Tracked and past wins together, newest first. A past deal with no date can't be placed. */
export const allWins = (deals: Deal[], past: Past[]): Win[] => [...deals.filter((d) => d.outcome === "won").map((d) => ({ id: d.id, name: d.name, size: d.size, type: d.type, on: closedOn(d)!, t: "deal" as const })), ...past.flatMap((d) => (d.on ? [{ id: d.id, name: d.name, size: d.size, type: d.type, on: d.on, t: "past" as const }] : []))].sort((a, b) => b.on.localeCompare(a.on));
/** Wins grouped by customer, most valuable first. */
export function customers(list: Win[]) {
  const by = new Map<string, { name: string; total: number; wins: Win[] }>();
  for (const w of list) { const k = w.name.trim().toLowerCase(), c = by.get(k) ?? { name: w.name, total: 0, wins: [] }; by.set(k, { ...c, total: c.total + w.size, wins: [...c.wins, w] }); }
  return [...by.values()].sort((a, b) => b.total - a.total);
}
/** Every win by the year it closed, tracked or past. A past deal with no date belongs to no year. */
export function byYear(deals: Deal[], past: Past[]) {
  const years = new Map<number, { year: number; total: number; wins: number }>();
  for (const { on, size } of allWins(deals, past)) {
    const year = Number(on.slice(0, 4)), y = years.get(year) ?? { year, total: 0, wins: 0 };
    years.set(year, { year, total: y.total + size, wins: y.wins + 1 });
  }
  return [...years.values()].sort((a, b) => b.year - a.year);
}
export const wins = (l: Deal[]) => l.filter((d) => d.outcome === "won").length;

const word = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const named = (text: string, d: { name: string }) => new RegExp(`(?<![\\p{L}\\p{N}])${word(plain(d.name))}(?![\\p{L}\\p{N}])`, "iu").test(text);
/** A step an entry seems to describe. Only ever a suggestion: plans and "not yet" are ignored. */
export function suggested(text: string, d: Deal): Stage | null {
  if (d.outcome !== "open") return null;
  for (const l of text.split(/\n|(?<=[.!?])\s+/)) {
    if (!named(l, d) || /\b(not|yet|if|might|may|will|would|should|could|need|needs|tomorrow|next|before|almost|hope|hoping)\b|n't/i.test(l)) continue;
    const pov = "(trial|pov|proof of value)", said = (a: string) => new RegExp(`\\b(${a})\\b.*\\b${pov}\\b|\\b${pov}\\b.*\\b(${a})`, "i").test(l);
    const s: Stage | null = /\b(finished|completed|passed|done)\b.*\btechnical (validation|evaluation)\b|\btechnical (validation|evaluation)\b.*\b(finished|completed?|passed|done)\b/i.test(l) ? "technical_validation" : said("finished|ended|completed?|passed|done") ? "pov_end" : said("started|began|kicked off") ? "pov_start" : /\bsigned\b(?! (off|up))/i.test(l) ? "won" : null;
    if (s && !has(d, s)) return s;
  }
  return null;
}

export interface Row { was: string; raw: string; product: string; size: number; stage: Stage; start: string | null; on: string | null; problem: string }
const cells = (t: string) => {
  const sep = t.split("\n")[0].includes("\t") ? "\t" : ",", rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i], r = rows.at(-1)!;
    if (quoted) { if (c === '"' && t[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else if (c === '"') quoted = false; else r[r.length - 1] += c; }
    else if (c === '"') quoted = true; else if (c === sep) r.push(""); else if (c === "\n") rows.push([""]); else if (c !== "\r") r[r.length - 1] += c;
  }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
};
const toDate = (t: string) => {
  const a = /^(\d{4})-(\d\d?)-(\d\d?)/.exec(t), b = /^(\d\d?)\/(\d\d?)\/(\d{4}|\d\d)\b/.exec(t);
  // Spreadsheets also write 29-Mar-24 or Mar 29, 2024.
  const e = /^(\d\d?)[- ]([a-z]{3})[a-z]*[- ,]+(\d{4}|\d\d)$/i.exec(t), f = /^([a-z]{3})[a-z]*\.? (\d\d?),? (\d{4})$/i.exec(t), month = (x: string) => String("janfebmaraprmayjunjulaugsepoctnovdec".indexOf(x.toLowerCase()) / 3 + 1), full = (x: string) => (x.length === 2 ? `20${x}` : x);
  const [y, m, d] = a ? [a[1], a[2], a[3]] : b ? [full(b[3]), b[1], b[2]] : e ? [full(e[3]), month(e[2]), e[1]] : f ? [f[3], month(f[1]), f[2]] : [];
  if (!y) return null;
  const s = `${y}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}`, x = new Date(`${s}T12:00:00Z`);
  return Number.isNaN(x.getTime()) || x.toISOString().slice(0, 10) !== s ? null : s;
};
const toAmount = (t: string) => { const m = /([\d.,]*\d)\s*([kmb])?\b/i.exec(t); return m ? Math.round(Number(m[1].replaceAll(",", "")) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]?.toLowerCase() as "k"] ?? 1)) || 0 : 0; };
const toStage = (t: string): Stage => (/won/i.test(t) ? "won" : /lost/i.test(t) ? "lost" : /technical (validation|evaluation|win)/i.test(t) ? "technical_validation" : /trial|proof|poc|pov/i.test(t) ? "pov_start" : /value|proposal/i.test(t) ? "value_assessment" : /workshop/i.test(t) ? "workshop" : /demo/i.test(t) ? "demo" : "first_meeting");
/** Reads a spreadsheet on this device. Only six columns are ever kept; the rest are named so the owner can see they're gone. */
export function readRows(text: string, today: string): { rows: Row[]; dropped: string[] } | null {
  const [head, ...body] = cells(text.replace(/^\uFEFF/, "")), used = new Set<number>();
  if (!head || !body.length) return null;
  const col = (re: RegExp) => { const i = head.findIndex((h, k) => !used.has(k) && re.test(h)); if (i >= 0) used.add(i); return i; };
  const product = col(/product/i), name = col(/description|account|customer|company|opportunity|deal|^name$/i), amount = col(/amount|size|value|acv|arr/i), stage = col(/stage|status|result/i), start = col(/start|created|opened/i), date = col(/close|date/i);
  if (name < 0 || amount < 0 || date < 0) return null;
  return {
    dropped: head.filter((h, i) => h && !used.has(i)),
    rows: body.slice(0, 200).map((r) => { const on = toDate(r[date] ?? ""), began = start < 0 ? null : toDate(r[start] ?? ""), size = toAmount(r[amount] ?? ""); return { was: r[name] || "No name", raw: r[amount] ?? "", product: product < 0 ? "" : r[product] ?? "", size, stage: stage < 0 ? "first_meeting" : toStage(r[stage] ?? ""), start: began && on && began <= on ? began : null, on, problem: !on ? "No date I can read" : on > today ? "The date is in the future" : !size ? "No amount" : "" }; }),
  };
}

/** `unread` is a close date that made no sense, so the owner can fix it. A size of 0 is a deal with no new revenue, which is left out; null is one the owner hasn't given. */
export interface PastRow { name: string; size: number | null; on: string | null; product: string; unread: string }
/** Past deals: customer, size, then a close date and product if the owner has them. Pasted from a spreadsheet, or typed one per line, with or without headings. */
export function readPast(text: string): PastRow[] {
  const t = text.replace(/^\uFEFF/, "").trim();
  if (!t) return [];
  // Typed by hand, "$1,200,000" isn't in quotes, so its commas mustn't split the line.
  const rows = cells(t.split("\n")[0].includes("\t") ? t : t.replace(/(?<=^|,)([ \t]*)(\$?\d{1,3}(?:,\d{3})+(?:\.\d+)?)(?=[ \t]*(?:,|\r?$))/gm, '$1"$2"').replace(/,[ \t]+"/g, ',"'));
  const find = (re: RegExp) => rows[0].findIndex((h) => re.test(h));
  let name = 0, size = 1, product = 2, date = -1;
  if (rows[0].length > 1 && !rows[0].some((x) => /\d/.test(x)) && find(/size|amount|acv|arr|value/i) >= 0) {
    [name, size, product, date] = [find(/description|account|customer|company|client|^name$/i), find(/size|amount|acv|arr|value/i), find(/product/i), find(/close|date/i)]; rows.shift();
    if (name < 0) name = [0, 1, 2, 3].find((i) => i !== size && i !== product && i !== date)!;
  } else if (rows.some((r) => toDate(r[2] ?? ""))) [date, product] = [2, 3];
  else if (rows.some((r) => toDate(r[3] ?? ""))) date = 3;
  return rows.slice(0, 500).map((r) => { const said = (r[date] ?? "").slice(0, 40), on = toDate(said); return { name: (r[name] ?? "").slice(0, 100), size: toAmount(r[size] ?? "") || (/^\$?\s*0+(\.0+)?$/.test(r[size] ?? "") ? 0 : null), on, product: product < 0 ? "" : (r[product] ?? "").slice(0, 200), unread: on ? "" : said }; });
}

/** One deal in the dropdown on People. A lost deal has no size, because its contract value is never shown. */
export interface Leaf { id: string; t: "deal" | "past" | "lost"; company: string; year: string; name: string; product: string; on: string | null; size: number | null }
/** Every deal, by customer. A closed deal sits in the year it closed, and an open one in this year. */
export function leaves(s: Pick<State, "deals" | "past" | "lost" | "roles" | "deal_roles">, today: string): Leaf[] {
  const company = (id: string) => (s.roles.find((r) => r.id === s.deal_roles[id]) ?? s.roles[0])?.company.trim() ?? "";
  return [...s.deals.map((d) => ({ d, t: "deal" as const, on: closedOn(d), year: (closedOn(d) ?? today).slice(0, 4) })), ...s.past.map((d) => ({ d, t: "past" as const, on: d.on, year: d.on?.slice(0, 4) ?? "No close date" })), ...s.lost.map((d) => ({ d: { ...d, size: null }, t: "lost" as const, on: d.on, year: d.on.slice(0, 4) }))]
    .map(({ d, ...x }) => ({ ...x, id: d.id, name: d.name, product: d.product, size: "outcome" in d && d.outcome === "lost" ? null : d.size, company: company(d.id) })).sort((a, b) => a.name.localeCompare(b.name) || (b.on ?? "").localeCompare(a.on ?? ""));
}
export const leafName = (d: Pick<Leaf, "name" | "product">) => (d.product ? `${d.name} | ${d.product}` : d.name);
/** Newest year first, with undated deals last. */
export const leafYears = (l: Leaf[]) => [...new Set(l.map((d) => d.year))].sort((a, b) => Number(/^\d/.test(b)) - Number(/^\d/.test(a)) || b.localeCompare(a));
/** Same customer, product and year, so only the date tells them apart. */
export const lookalike = (d: Leaf, all: Leaf[]) => all.some((x) => x.id !== d.id && x.company === d.company && x.year === d.year && leafName(x) === leafName(d));
