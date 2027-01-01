import type { Accomplishment, Audience, State } from "../data.ts";
import type { Snapshot } from "./Page.tsx";
import { flagsOf } from "../career/flags.ts";
import { projects, type ProjectKey } from "./projects.ts";
import { reads } from "../career/years.ts";
import { customerList } from "./customers.ts";
import { results } from "./results.ts";
import { daysBetween } from "../deals/logic.ts";

/** The most pieces of work one page shows. The server allows no more than this in a link. */
export const MOST = 12;
const year = (s: string) => s.slice(0, 4);
export const years = (a: string, b: string | null) => (b && year(a) === year(b) ? year(a) : `${year(a)} to ${b ? year(b) : "now"}`);
/** Bullets that show this audience's strengths come first. Otherwise they keep the owner's order. */
export const ordered = (list: Accomplishment[], a: Audience | undefined) => {
  const want = (a?.strengths ?? []).map((x) => x.toLowerCase()), score = (s: Accomplishment) => s.skills.reduce((n, k) => { const i = want.indexOf(k.toLowerCase()); return n + (i < 0 ? 0 : want.length - i); }, 0);
  return list.map((s, i) => ({ s, i, n: score(s) })).sort((x, y) => y.n - x.n || x.i - y.i).map((x) => x.s);
};
/** Built from an explicit list of public fields. Private details, journal text and names never enter it. */
export function snapshot(s: State, a: Audience | undefined, o: { years: boolean; deals: boolean; quotes: boolean; projects: ProjectKey[]; results?: boolean; values?: boolean; work?: boolean; customers?: boolean }, today: string): Snapshot {
  const roles = [...s.roles], first = roles.at(-1), closed = s.deals.filter((d) => d.outcome !== "open"), won = closed.filter((d) => d.outcome === "won").length;
  const n = first ? Math.floor(daysBetween(first.start_date, today) / 365.25) : 0;
  const classic: Snapshot = {
    name: s.profile?.name ?? "", pitch: a?.pitch || s.profile?.tagline || "", location: s.profile?.location ?? "", email: s.profile?.email ?? "", linkedin: s.profile?.linkedin ?? "",
    numbers: [...(o.years && n > 0 ? [{ big: String(n), label: n === 1 ? "year of experience" : "years of experience" }] : []), ...(o.deals && closed.length ? [{ big: `${won} of ${closed.length}`, label: "closed deals won" }] : [])],
    stories: ordered(s.accomplishments.filter((x) => x.in_portfolio), a).slice(0, MOST).map((x) => { const r = s.roles.find((y) => y.id === x.role_id); return { title: reads(x), years: x.by_year.map(({ year, value, note }) => ({ year, value, note })), metric: x.metric ?? "", about: [r?.company, x.happened_on && year(x.happened_on)].filter(Boolean).join(", "), situation: x.situation ?? "", action: x.action ?? "", result: x.result ?? "" }; }),
    quotes: o.quotes ? s.praise.filter((p) => p.permission === "agreed").slice(0, 6).map((p) => ({ quote: p.quote, who: p.from_role || "Someone I worked with" })) : [],
    projects: projects(o.projects),
    // Field Notes is shown with the owner's own timeline. A marker is only a month on a role: its words, and their next goal, stay private.
    ...(o.projects.includes("field-notes") && roles.length > 0 && { career: { on: today, tagline: s.profile?.tagline ?? "", roles: roles.map(({ company, title, start_date, end_date }) => ({ company, title, start_date, end_date })), flags: flagsOf(s.accomplishments.filter((x) => x.starred), roles, today).flatMap((f) => { const role = roles.findIndex((r) => r.id === f.role_id); return role < 0 ? [] : [{ role, month: f.happened_on?.slice(0, 7) ?? null }]; }) } }),
  };
  // Once the owner has written their portfolio words, the page takes its three-page form, and the timeline stays off it.
  const w = s.profile?.portfolio;
  if (w) {
    const { quota: _, values, ...brief } = w, r = o.results === false ? null : results(s, w), c = o.customers ? customerList(s) : null;
    const { career: _career, ...rest } = classic;
    return { ...rest, pitch: a?.pitch ?? "", numbers: [], stories: o.work ? classic.stories : [], brief: { ...brief, extra: r?.latest ? null : brief.extra, values: o.values === false ? [] : values, projects: (w.projects ?? []).filter((p) => o.projects.includes(p.key)) }, ...(r && { results: r }), ...(c && { customers: c }) };
  }
  return classic;
}
