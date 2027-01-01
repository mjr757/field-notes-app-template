import type { Words } from "./portfolio/words.ts";
export interface Role { id: string; company: string; title: string; start_date: string; end_date: string | null; summary: string | null; scope: string | null; grew: string | null; updated_at: string }
/** `flag` holds what the owner changed about this year's marker on the timeline. It never leaves the private app. */
export interface YearResult { year: string; value: string; note: string; flag?: { text?: string; on?: string; hide?: boolean } }
/** A bullet under a role. The database calls it an accomplishment. */
export interface Accomplishment {
  id: string; role_id: string; journal_entry_id: string | null; opportunity_id: string | null; in_portfolio: boolean; in_resume: boolean; starred: boolean; position: number; short: string | null; by_year: YearResult[]; flag_text: string | null; title: string; happened_on: string | null; date_is_approximate: boolean;
  situation: string | null; action: string | null; result: string | null; metric: string | null; skills: string[]; private_text: string | null; updated_at: string;
}
export interface Note { id: string; entry_date: string; raw_text: string; hidden_at: string | null }
/** `relationship` is what the owner typed before a company was chosen. It becomes the starting job title. */
export interface Person { id: string; name: string; relationship: string | null; left_off: boolean; updated_at: string }
/** One company where someone worked with the owner. `still` means they're there now. */
export interface Place { id: string; person_id: string; company: string; title: string | null; from_year: number | null; to_year: number | null; still: boolean }
export type Permission = "not_asked" | "asked" | "agreed" | "declined";
export interface Praise { id: string; quote: string; from_name: string; from_role: string | null; permission: Permission; accomplishment_id: string | null; updated_at: string }
export interface Profile { name: string | null; tagline: string | null; next_role: string | null; location: string | null; email: string | null; linkedin: string | null; education: string | null; portfolio?: Words | null }
export type Stage = "first_meeting" | "demo" | "workshop" | "value_assessment" | "pov_start" | "pov_end" | "technical_validation" | "won" | "lost";
export interface Deal { id: string; name: string; product: string; size: number; type: "new_logo" | "expansion" | "renewal" | "cross_sell"; /** Contract length. Null until the owner says. */ years: number | null; /** A multi-year win: one year before uplift, and the percentage it got. `size` includes it. Both null until settled. */ annual: number | null; uplift: number | null; outcome: "open" | "won" | "lost"; start: string | null; learned: string | null; ask_again_on: string | null; went_quiet: boolean; lost_reason: string | null; updated_at: string; steps: { stage: Stage; on: string }[] }
/** A win from before the owner tracked deals. With a close date it counts in that year's total. From RATES_FROM it counts in win rates too. It has no steps, so it stays out of average times. */
export interface Past { id: string; name: string; product: string; size: number; on: string | null; learned: string | null; /** Whether there was a POV. Null until the owner says. */ pov: boolean | null; /** Null until the owner says. */ type: Deal["type"] | null; /** Contract length. Null until the owner says. */ years: number | null; /** A multi-year win: one year before uplift, and the percentage it got. `size` includes it. Both null until settled. */ annual: number | null; uplift: number | null; updated_at: string }
/** A loss from before the owner tracked deals. It has no contract value, on purpose: the owner never wants one shown for a lost deal. */
export interface Loss { id: string; name: string; product: string; on: string; lost_reason: string | null; learned: string | null; pov: boolean | null; updated_at: string }
/** Industry and size for the portfolio's customer list. `name` is the customer's description on a deal, in lower case. */
export interface Described { name: string; industry: string; fortune: 100 | 500 | null; revenue: string | null }
/** Extra quota credit for a longer contract, by the year the deal closes. */
export interface Uplift { year: number; years: number; pct: number }
export interface Audience { id: string; name: string; pitch: string | null; strengths: string[]; updated_at: string }
export interface Criterion { id: string; criterion: string; question: string | null; gap: string | null; uses_deals: boolean; rating: number | null; sort: number; evidence: string[]; updated_at: string }
/** Never who it was sent to: that stays in your own notes. */
export interface ShareLink { id: string; audience: string; created_at: string; expires_at: string; events: { kind: "open" | "download"; at: string }[] }
export interface Needed { area: string; role_id: string | null; label: string; sort: number; item: string; have: number; need: number; done: boolean }
/** Days the owner didn't work. Both dates are included. */
export interface TimeOff { id: string; start_date: string; end_date: string; kind: "vacation" | "holiday" | "day_off" | "other"; label: string | null; updated_at: string }
export interface State {
  time_off: TimeOff[]; places: Place[]; together: { accomplishment_id: string; person_id: string }[];
  /** Who worked on each deal, and the job the owner had for it. */
  crew: { deal_id: string; person_id: string }[]; deal_roles: Record<string, string | null>;
  profile: Profile | null; people: Person[]; praise: Praise[]; done: { journal_entry_id: string; line: string }[];
  roles: Role[]; accomplishments: Accomplishment[]; notes: Note[]; needed: Needed[];
  deals: Deal[]; past: Past[]; lost: Loss[]; described: Described[]; targets: { year: number; target: number }[]; uplifts: Uplift[]; audiences: Audience[]; criteria: Criterion[]; links: ShareLink[];
  /** Whether this app can send email at all. Without it, nothing mentions the 5am email. */
  email: boolean;
  /** Missing until it has run once. It is on by default. */
  reminder: { enabled: boolean; days: number[]; last_sent_on: string | null; last_error: string | null } | null;
  backup: { last_ok: string | null; last_error: string | null };
}

/** What the drawer shows. "new" forms can start with some fields filled in. */
export type Open =
  | { t: "role" | "accomplishment" | "note" | "person" | "praise" | "deal" | "past" | "lost"; id: string }
  | { t: "profile" | "more" | "remind" | "new-deal" | "past-deals" | "words" | "customer-details" | "bring-file" }
  | { t: "target"; year?: number }
  | { t: "edit-deal" | "edit-past" | "edit-lost" | "edit-audience"; id: string }
  | { t: "edit-criterion"; id?: string }
  | { t: "edit-person"; id?: string; bullet?: string }
  | { t: "add-company"; id: string }
  | { t: "customer-detail"; id: string; back?: boolean } // the customer's description, and whether it was opened from the whole list
  | { t: "customer"; id: string } // the id is the customer's description
  | { t: "deal-list"; title: string; groups: [string, Deal[], ((d: Deal) => string)?][] }
  | { t: "edit-praise"; id?: string; from?: Partial<Praise> }
  | { t: "skill"; id: string }
  | { t: "edit-role"; id?: string }
  | { t: "edit-flags"; id: string }
  | { t: "edit-accomplishment"; id?: string; from?: Partial<Accomplishment> };

const p2 = (n: number) => String(n).padStart(2, "0");
/** The owner's own date, from their device. The server's clock is in another time zone. */
export const today = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const at = (s: string) => new Date(`${s}T12:00:00`);
export const long = (s: string) => at(s).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
export const weekday = (s: string) => at(s).toLocaleDateString("en-US", { weekday: "short" });
export const short = (s: string) => at(s).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(s.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }) });
export const month = (s: string) => at(s).toLocaleDateString("en-US", { month: "short", year: "numeric" });
export const span = (r: Pick<Role, "start_date" | "end_date">) => `${month(r.start_date)} to ${r.end_date ? month(r.end_date) : "now"}`;
export const when = (a: Accomplishment) => (a.happened_on ? (a.date_is_approximate ? `Around ${month(a.happened_on)}` : month(a.happened_on)) : "No date yet");
export const yearOf = (s: string) => { const d = at(s), y = d.getFullYear(); return y + (d.getTime() - new Date(y, 0, 1).getTime()) / (365.25 * 864e5); };
export const addDays = (s: string, n: number) => { const d = at(s); d.setDate(d.getDate() + n); return today(d); };
export const monday = (s: string) => addDays(s, -((at(s).getDay() + 6) % 7));
/** Calendars start on Sunday. The Week page is still a work week, Monday first. */
export const sunday = (s: string) => addDays(s, -at(s).getDay());
/** The days the 5am email asks about until the owner picks others. 0 is Sunday. */
export const WORKDAYS = [1, 2, 3, 4, 5];
export const isWeekend = (s: string) => at(s).getDay() % 6 === 0;
export const monthName = (s: string) => at(`${s.slice(0, 7)}-15`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
/** Entries are stored exactly as written. This only tidies the first sentence for headings. */
export const headline = (n: Note) => { const l = lines(n)[0] ?? "", first = l.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? l; const t = first.replace(/[.]$/, ""); return t.length > 90 ? `${t.slice(0, 88).replace(/\s+\S*$/, "")}…` : t; };
export const lines = (n: Note) => n.raw_text.split("\n").map((l) => l.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);
/** Things written as "Need to…", "Follow up…" or "Remember to…". */
export const looseEnds = (text: string) => text.split("\n").flatMap((l) => { const m = /\b(?:need to|remember to|follow up)\s+(.+)/i.exec(l); return m ? [m[1].replace(/[.\s]+$/, "").slice(0, 500)] : []; }).filter(Boolean);
/** People named in some text: by full name, or by first name when only one person has it. */
export const mentioned = (text: string, people: Person[]) => {
  const low = text.toLowerCase(), first = (p: Person) => p.name.split(/\s+/)[0].toLowerCase(), firsts = new Map<string, number>();
  for (const p of people) firsts.set(first(p), (firsts.get(first(p)) ?? 0) + 1);
  const has = (w: string) => low.includes(w.toLowerCase()) && new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text);
  return people.filter((p) => has(p.name) || (first(p).length > 1 && firsts.get(first(p)) === 1 && has(first(p))));
};
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const skillsOf = (list: Accomplishment[]) => {
  const n = new Map<string, number>();
  for (const a of list) for (const s of a.skills) n.set(s, (n.get(s) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

async function send(method: string, path: string, body?: unknown) {
  let r: Response;
  try {
    r = await fetch(`/api/${path}`, { method, redirect: "manual", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Can't reach the app. Check your connection and try again.");
  }
  if (r.type === "opaqueredirect" || r.status === 403) throw new Error("Your sign-in has expired. Copy anything unsaved, then reload the page.");
  return r;
}
const failed = (data: { error?: string } | null) => new Error(data?.error ?? "Something went wrong. Try again.");
export async function api(method: string, path: string, body?: unknown) {
  const r = await send(method, path, body), data = (await r.json().catch(() => null)) as { error?: string } | null;
  if (!r.ok || !data) throw failed(data);
  return data;
}
/** For an answer that's a file instead of data. */
export async function apiFile(path: string, body: unknown) {
  const r = await send("POST", path, body);
  if (!r.ok) throw failed((await r.json().catch(() => null)) as { error?: string } | null);
  return r.blob();
}
const fresh = () => api("GET", `state?today=${today()}`) as unknown as Promise<State>;
/** The page arrives with the record in it (worker/index.ts), which saves a second trip. It's used once; after that, or without it, the app asks. */
export const load = async () => {
  const sent = document.getElementById("record"), text = sent?.textContent;
  sent?.remove();
  return text ? (JSON.parse(text) as State) : fresh();
};
