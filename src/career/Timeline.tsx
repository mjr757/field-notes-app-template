import { useEffect, useRef, type ReactNode } from "react";
import { span, today, yearOf } from "../data.ts";

export interface TimelineRole { id: string; company: string; title: string; start_date: string; end_date: string | null }
/** A starred bullet, or one year of it. `id` is the bullet it opens. `guess` means only the year is known. */
export interface Flag { id: string; key: string; role_id: string; title: string; happened_on: string | null; guess?: boolean }

/** Turns any set of roles into a line from 0 to 1. Width follows time, except that a very short job gets enough room for its name. */
export function scale(input: TimelineRole[], now = yearOf(today())) {
  const roles = [...input].sort((a, b) => a.start_date.localeCompare(b.start_date)), starts: number[] = [];
  for (const r of roles) starts.push(Math.max(yearOf(r.start_date), (starts.at(-1) ?? -Infinity) + 0.08));
  const end = Math.max(now, starts.at(-1)! + 0.3), stops = [...starts, end], years = starts.map((a, i) => stops[i + 1] - a), sum = years.reduce((a, b) => a + b, 0);
  const wide = years.map((y) => Math.max(y / sum, Math.min(0.14, 0.6 / years.length))), all = wide.reduce((a, b) => a + b, 0), edge = [0];
  for (const w of wide) edge.push(edge.at(-1)! + w / all);
  const at = (t: number) => { let i = 0; while (i < years.length - 1 && t > stops[i + 1]) i++; return edge[i] + (edge[i + 1] - edge[i]) * Math.min(1, Math.max(0, (t - stops[i]) / years[i])); };
  return { at, start: starts[0], end, roles: roles.map((r, i) => ({ r, a: starts[i], b: stops[i + 1] })) };
}
type Scale = ReturnType<typeof scale>;

/** Each year from January to December, cut off where the first role starts and at today. */
export const yearMarks = (g: Scale) => Array.from({ length: Math.ceil(g.end) - Math.floor(g.start) }, (_, i) => { const year = Math.floor(g.start) + i; return { year, a: g.at(Math.max(year, g.start)), b: g.at(Math.min(year + 1, g.end)) }; });

/** A highlight with a date sits on it. The rest are spread across their role. Ones that land close together move apart by `gap`. */
export function placeFlags(flags: Flag[], g: Scale, gap = 0.025) {
  const loose = new Map<string, number>(), count = new Map<string, number>(), room = Math.min(gap, 0.96 / (flags.length + 1));
  for (const f of flags) if (!f.happened_on) count.set(f.role_id, (count.get(f.role_id) ?? 0) + 1);
  const at = flags.map((f) => {
    const role = g.roles.find((x) => x.r.id === f.role_id) ?? g.roles.at(-1)!;
    if (f.happened_on) return { f, x: g.at(Math.min(role.b, Math.max(role.a, yearOf(f.happened_on)))) };
    const n = (loose.get(f.role_id) ?? 0) + 1; loose.set(f.role_id, n);
    return { f, x: g.at(role.a + ((role.b - role.a) * n) / (count.get(f.role_id)! + 1)) };
  }).sort((a, b) => b.x - a.x);
  let last = Infinity;
  const left = at.map(({ f, x }) => { last = Math.min(x, 0.985, last - room); return { f, x: last }; }).reverse();
  let first = 0.01 - room; // a crowd near the start runs out of room on the left, so it moves right again
  return left.map(({ f, x }) => { first = Math.max(x, first + room); return { f, x: first }; });
}

interface Look { roles: TimelineRole[]; flags: Flag[]; selected?: string; lit?: Set<string>; next?: string | null; now?: number; onRole?: (id: string) => void; onFlag?: (id: string) => void; onNext?: () => void }
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

/** A button where something happens, and plain text where nothing does. */
const Part = ({ on, children, ...rest }: { on?: () => void; children?: ReactNode; className: string; style?: React.CSSProperties; "aria-label"?: string; "aria-pressed"?: boolean; "data-tip"?: string }) => (on ? <button onClick={on} {...rest}>{children}</button> : <div {...rest}>{children}</div>);

/**
 * A plain starting picture of a career: a bar for each role, a dot for each highlight, and the years underneath.
 * It's here to be replaced. See "Your design" in docs/SETUP_INTERVIEW.md. Without the three handlers it needs no script, so the shared page can use it too.
 */
export function Timeline({ roles, flags, selected, lit, next, now, onRole, onFlag, onNext }: Look) {
  const box = useRef<HTMLDivElement>(null), g = scale(roles, now), least = Math.max(300, roles.length * 170, flags.length * 26), years = yearMarks(g), every = Math.max(1, Math.ceil(46 / (least / years.length)));
  // Opens on today. Picking a role that's out of sight brings it in.
  useEffect(() => { const el = box.current!; el.scrollLeft = el.scrollWidth; }, []);
  useEffect(() => { const el = box.current!, job = el.querySelector<HTMLElement>("[aria-pressed=true]"); if (job && (job.offsetLeft < el.scrollLeft || job.offsetLeft + job.offsetWidth > el.scrollLeft + el.clientWidth)) el.scrollLeft = job.offsetLeft - 20; }, [selected]);
  return <div className="tl" ref={box}><div className="tl-in" style={{ minWidth: least }}>
    <div className="tl-dots">{placeFlags(flags, g, 26 / least).map(({ f, x }) => <Part key={f.key} on={onFlag && (() => onFlag(f.id))} className={`tl-dot ${f.happened_on ? "" : "open"} ${lit && !lit.has(f.id) ? "fade" : ""}`} style={{ left: pct(x) }} aria-label={f.title ? (f.happened_on ? f.title : `${f.title}. No year yet`) : undefined} data-tip={f.title ? f.title + (f.happened_on ? "" : "\nNo year yet") : undefined} />)}</div>
    <div className="tl-jobs">{g.roles.map(({ r, a, b }) => <Part key={r.id} on={onRole && (() => onRole(r.id))} className={`tl-job ${selected === r.id ? "on" : ""}`} style={{ left: pct(g.at(a)), width: pct(g.at(b) - g.at(a)) }} aria-pressed={onRole ? selected === r.id : undefined} aria-label={onRole ? `${r.title}, ${r.company}, ${span(r)}` : undefined} data-tip={onRole ? `${r.title}\n${r.company}, ${span(r)}` : undefined}><b>{r.title}</b><span>{r.company}</span></Part>)}</div>
    <div className="tl-years" aria-hidden="true">{years.map(({ year, a, b }, i) => <span key={year} style={{ left: pct(a), width: pct(b - a) }}>{(b - a) * least > 30 && (years.length - 1 - i) % every === 0 && year}</span>)}</div></div>
    {onNext && <button className="tl-next lk" onClick={onNext}>{next ? `Next: ${next}` : "Add the role you want next"}</button>}</div>;
}
