import { mentioned, today, type Note, type Person, type Place, type State } from "../data.ts";

export const key = (company: string) => company.trim().toLowerCase();
export interface Company { key: string; name: string; years: string; mine: boolean; now: boolean; people: { p: Person; at: Place }[] }

const span = (a: number, b: number | null) => (b === null ? `${a} to now` : a === b ? String(a) : `${a} to ${b}`);
export const placeYears = (x: Pick<Place, "from_year" | "to_year" | "still">) =>
  x.from_year ? (x.still ? span(x.from_year, null) : x.to_year ? span(x.from_year, x.to_year) : `From ${x.from_year}`) : x.still ? "Still there" : x.to_year ? `Until ${x.to_year}` : "";

/** Every company, oldest first: the owner's own from Career, plus any added only for a person. */
export function companies(s: Pick<State, "roles" | "places" | "people">): Company[] {
  const all = new Map<string, Company & { start: number }>(), who = new Map(s.people.map((p) => [p.id, p]));
  for (const r of [...s.roles].sort((a, b) => a.start_date.localeCompare(b.start_date))) {
    const k = key(r.company), had = all.get(k), start = had?.start ?? Number(r.start_date.slice(0, 4));
    const ends = s.roles.filter((x) => key(x.company) === k).map((x) => x.end_date), now = ends.includes(null);
    all.set(k, { key: k, name: r.company.trim(), mine: true, now, start, years: span(start, now ? null : Math.max(...ends.map((e) => Number(e!.slice(0, 4))))), people: [] });
  }
  for (const x of s.places) {
    const p = who.get(x.person_id), k = key(x.company);
    if (!p) continue;
    const c = all.get(k) ?? { key: k, name: x.company.trim(), mine: false, now: false, start: Infinity, years: "", people: [] };
    if (!c.mine) c.start = Math.min(c.start, x.from_year ?? Infinity);
    c.people.push({ p, at: x }); all.set(k, c);
  }
  const list = [...all.values()].map((c) => ({ ...c, start: c.start === Infinity ? 0 : c.start })); // no year known: before the rest
  for (const c of list) c.people.sort((a, b) => a.p.name.localeCompare(b.p.name));
  return list.sort((a, b) => a.start - b.start);
}

/** Where someone worked with the owner, newest first. */
export function placesOf(s: Pick<State, "roles" | "places" | "people">, id: string, all = companies(s)) {
  const order = new Map(all.map((c, i) => [c.key, i]));
  return s.places.filter((x) => x.person_id === id).sort((a, b) => order.get(key(b.company))! - order.get(key(a.company))!);
}
export const titleOf = (s: Pick<State, "roles" | "places" | "people">, p: Person) => { const at = placesOf(s, p.id)[0]; return (at ? at.title : p.relationship) ?? ""; };

/** Only job titles the owner has typed for someone, once each. Nothing is made up. */
export const titles = (places: Place[]) => {
  const seen = new Map<string, string>();
  for (const x of places) { const t = x.title?.trim(); if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t); }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
};
export const sameName = (people: Person[], name: string) => { const n = name.trim().replace(/\s+/g, " ").toLowerCase(); return n ? people.filter((p) => p.name.trim().replace(/\s+/g, " ").toLowerCase() === n) : []; };

/** A To box takes a year or "Now". */
export function readYears(from: string, to: string): { from_year: number | null; to_year: number | null; still: boolean } | string {
  const year = (t: string) => (/^(19[5-9]\d|20\d\d)$/.test(t) ? Number(t) : null), a = from.trim(), b = to.trim(), still = /^(now|present|today)$/i.test(b);
  if ((a && !year(a)) || (b && !still && !year(b))) return "Use a four-digit year, or “Now” in the To box.";
  if (a && b && !still && year(b)! < year(a)!) return "The last year is before the first.";
  if (a && year(a)! > Number(today().slice(0, 4))) return "The first year is in the future.";
  return { from_year: year(a), to_year: still ? null : year(b), still };
}

/** Which entries name each person. Worked out once, because it reads the whole journal. */
export function entriesFor(notes: Note[], people: Person[]) {
  const out = new Map<string, Note[]>();
  for (const n of notes) if (!n.hidden_at) for (const p of mentioned(n.raw_text, people)) out.set(p.id, [...(out.get(p.id) ?? []), n]);
  return out;
}
