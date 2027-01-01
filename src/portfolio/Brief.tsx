import type { Snapshot } from "./Page.tsx";
import { BIG, over, passed, usd1, type Line, type Results } from "./results.ts";
import { worded, type Project } from "./projects.ts";
import type { Words } from "./words.ts";
import { usd } from "../deals/logic.ts";

const noon = (s: string) => new Date(`${s}T12:00:00Z`);
const say = (s: string, o: Intl.DateTimeFormatOptions) => noon(s).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
const dayOf = (s: string) => say(s, { month: "long", day: "numeric" }), monthOf = (s: string) => say(s, { month: "long", year: "numeric" });
/** How far through its year a day falls, from 0 to 1. */
const through = (s: string) => { const y = Number(s.slice(0, 4)), a = Date.UTC(y, 0, 1); return (noon(s).getTime() - a) / (Date.UTC(y + 1, 0, 1) - a); };

interface Size { name: string; W: number; H: number; L: number; R: number; T: number; months: string[]; one: boolean }
const WIDE: Size = { name: "wide", W: 700, H: 278, L: 58, R: 596, T: 14, months: ["Jan", "Mar", "May", "Jul", "Sep", "Nov"], one: true };
const SMALL: Size = { name: "small", W: 360, H: 300, L: 52, R: 352, T: 56, months: ["Jan", "Apr", "Jul", "Oct"], one: false };

/** Running totals for the quota year and the years on either side of it, on one calendar. */
function Pace({ r, star, s }: { r: Results; star: string; s: Size }) {
  const { L, R, T } = s, B = s.H - 28, most = Math.max(r.quota, ...r.lines.map((l) => l.points.at(-1)!.total)), step = [1e5, 25e4, 5e5, 1e6, 2e6, 3e6, 5e6, 1e7, 2e7, 5e7].find((n) => most / n <= 4.2) ?? most / 4, top = Math.ceil(most / step) * step;
  const x = (d: string) => L + through(d) * (R - L), y = (v: number) => B - (v / top) * (B - T);
  const path = (l: Line) => `M${L} ${B}${l.points.map((p) => `H${x(p.on).toFixed(1)}V${y(p.total).toFixed(1)}`).join("")}`;
  const ends = r.lines.map((l) => ({ l, at: l.points.at(-1)! })).sort((a, b) => b.at.total - a.at.total), newest = r.lines.find((l) => l.year > r.year), late = newest && through(newest.points.at(-1)!.on) < 0.75, gap = r.lines.length > 2 ? 110 : 162;
  const name = (l: Line) => `${l.year}${l.year > r.year ? star : ""}`, tone = (l: Line) => (l.year > r.year ? "late" : l.year < r.year ? "first" : "base");
  let low = -Infinity;
  return <svg className={`pace ${s.name}`} viewBox={`0 0 ${s.W} ${s.H}`} role="img" aria-label={`Running total of closed deals. ${ends.map(({ l, at }) => `${l.year} reached ${usd(at.total)} by ${dayOf(at.on)}.`).join(" ")}`}>
    {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><path d={`M${L} ${y(v)}H${R}`} className="grid" /><text x={L - 6} y={y(v) + 5} textAnchor="end" className="ax">{v ? usd(v).replace(/\.00M/, "M") : "0"}</text></g>)}
    {s.months.map((m, i) => <text key={m} x={L + (i / s.months.length) * (R - L)} y={B + 20} className="ax">{m}</text>)}
    <path d={`M${L} ${y(r.quota)}H${R}`} className="quota" /><text x={L + 8} y={y(r.quota) + 18} className="lb">{r.year} quota</text>
    {r.lines.map((l) => <path key={l.year} d={path(l)} className={`run ${tone(l)}`} />)}
    {r.lines.map((l) => { const on = passed(l, r.quota); return on && <g key={l.year}><circle cx={x(on)} cy={y(l.points.find((p) => p.on === on)!.total)} r={s.one ? 6 : 5} className={`mk ${tone(l)}`} />{s.one && <text x={x(on) - 10} y={y(r.quota) - 12} textAnchor="end" className="lb">{dayOf(on)}</text>}</g>; })}
    {s.one ? ends.map(({ l, at }) => {
      if (late && l.year > r.year) return <g key={l.year}><text x={x(at.on) + 4} y={y(at.total) - 26} className="yr">{name(l)}</text><text x={x(at.on) + 4} y={y(at.total) - 9} className="lb">{usd(at.total)} by {dayOf(at.on)}</text></g>;
      const t = Math.max(y(at.total) + 4, low + 44); low = t; // two years can end close together
      return <g key={l.year}><path d={`M${R + 8} ${t - 16}v34`} className={`tick ${tone(l)}`} /><text x={R + 17} y={t} className="yr">{name(l)}</text><text x={R + 17} y={t + 18} className="lb">{usd(at.total)}</text></g>;
    }) : r.lines.map((l, i) => { const at = l.points.at(-1)!; return <g key={l.year}><path d={`M${L + i * gap} 6v36`} className={`tick ${tone(l)}`} /><text x={L + 9 + i * gap} y={22} className="yr">{name(l)}</text><text x={L + 9 + i * gap} y={40} className="lb">{usd(at.total)}</text></g>; })}
  </svg>;
}

/** The first page: who the owner is, and the proof in four numbers. */
export function One({ p }: { p: Snapshot }) {
  const { role, hook, about, claims } = p.brief!, r = p.results;
  // The latest year leads. The quota year follows, with its percent on a new line under it.
  const now = r?.lines.find((l) => l.year > r.year), nacv = "NACV attained in";
  const kpi: { big: string; label: string; more?: string }[] = [...(!r ? [] : now ? [{ big: usd(now.points.at(-1)!.total), label: `${nacv} ${now.year}` }, { big: usd(r.closed), label: `${nacv} ${r.year}`, more: `${r.percent}% of quota` }]
    : [{ big: `${r.percent}%`, label: `of quota in ${r.year}` }, { big: usd(r.closed), label: `${nacv} ${r.year}` }]), ...claims].filter((x) => x.big);
  return <header className="p-one"><div className="inner"><h1 className={p.name.length > 24 ? "wrap" : ""}>{p.name || "Your name"}</h1>{role && <p className="pline">{role}</p>}
    {(p.pitch || hook) && <p className="hook">{p.pitch || hook}</p>}{about && <p className="bio">{about}</p>}
    {kpi.length > 0 && <div className="kpis">{kpi.map((k) => <div key={k.label}><b>{k.big}</b><span>{k.label}{k.more && <><br />{k.more}</>}</span></div>)}</div>}</div></header>;
}

/** How many times bigger, in words, rounded to the nearest whole number. Null when it's too close to 1 to say. */
export const times = (now: number, then: number) => { const x = now / then, n = Math.round(x), word = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n]; return x < 1.75 || !word ? null : `${Math.abs(x - n) < 0.05 ? "" : x < n ? "nearly " : "more than "}${word} times`; };

/** The second page: how each year compares, then every win by size. */
export function Two({ p }: { p: Snapshot }) {
  const r = p.results, b = p.brief!;
  if (!r) return null;
  const star = b.note ? "*" : "", base = r.lines.find((l) => l.year === r.year)!, late = r.lines.find((l) => l.year > r.year), a = passed(base, r.quota), c = late && passed(late, r.quota), most = Math.max(...r.sizes.map((x) => x.count));
  const gap = r.closed > r.quota ? `I closed ${usd(r.closed)}, which was ${over(r)} more than my quota.` : `I closed ${usd(r.closed)}.`;
  const stats = [{ big: `${r.percent}%`, head: `of quota in ${r.year}`, text: gap }, ...(r.average ? [{ big: usd(r.average.now), head: `average deal in ${r.year}${r.average.noRenewals ? "†" : ""}`, text: r.average.before ? `${r.average.now > r.average.before ? "Up from" : "Compared with"} ${usd(r.average.before)} in ${Number(r.year) - 1}${b.before ? `, ${b.before}` : ""}.` : "" }] : []), ...(b.extra?.big ? [b.extra] : [])];
  const first = r.lines.find((l) => l.year < r.year), start = first?.points.at(-1)!.total, n = r.latest, grew = n && Math.round((n.closed / r.closed - 1) * 100), x = n && start ? times(n.closed, start) : null, dagger = n ? n.noRenewals : r.average?.noRenewals;
  // Growth, deals won with their average, and POV success. Before there's a later year, the quota year's own results show.
  const shown = !n ? stats : [{ big: `${grew! > 0 ? "+" : ""}${grew}%`, head: "net growth year over year", text: `${usd(n.closed)} in ${n.year}, ${grew! > 0 ? "up from" : "compared with"} ${usd(r.closed)} in ${r.year}.` }, { big: String(n.wins), head: `${n.wins === 1 ? "deal" : "deals"} won in ${n.year}`, text: n.average ? `Average deal size of ${usd(n.average)}${n.noRenewals ? "†" : ""}.` : "" }, ...(n.pov ? [{ big: `${Math.round((n.pov.won / n.pov.ran) * 100)}%`, head: `POV success rate in ${n.year}`, text: `${n.pov.won} of ${n.pov.ran} proofs of value ended in a win.` }] : [])];
  const lead = !n ? gap : x ? `I closed ${usd(n.closed)} in ${n.year}, ${x} what I closed in ${first!.year}${b.before ? `, ${b.before}` : ""}.` : `I closed ${usd(n.closed)} in ${n.year} and ${usd(r.closed)} in ${r.year}.`;
  return <><section className="p-two"><h2>The Results</h2>
    <p className="lead2">{r.latest || !c || !a ? lead : `By ${dayOf(c)}, ${late.year}${star} I had closed more than my entire ${r.year} quota. In ${r.year}, that took me until ${dayOf(a)}.`}</p>
    <p className="what">Running total of net new contract value (NACV) closed each year</p><Pace r={r} star={star} s={WIDE} /><Pace r={r} star={star} s={SMALL} />
    <div className="stats">{shown.map((x) => <div key={x.head}><b>{x.big}</b><strong>{x.head}</strong><p>{x.text}</p></div>)}</div></section>
    <section className="p-deals"><h2>Deals I’ve Helped Win, By Size</h2><p className="dim">{r.wins} {r.wins === 1 ? "win" : "wins"} from {monthOf(r.from)} through {monthOf(r.to)}.</p>
      <div className="rows"><div className="hd"><span>Deal size</span><span>Deals won</span><span>Total value</span></div>{r.sizes.map((x, i) => <div key={x.label} className={i < BIG ? "lg" : ""}><span>{x.label}</span><div><i style={{ width: `${(x.count / most) * 78}%` }} /><b>{x.count}</b></div><span>{x.total ? usd1(x.total) : "$0"}</span></div>)}</div>
      {(b.note || dagger) && <p className="fnote">{b.note && `* ${b.note}`}{b.note && dagger && <br />}{dagger && "† Average deal size leaves out renewals that had no expansion."}</p>}</section></>;
}

/** The third page: the owner's values, and a short line on each project. */
export function Values({ list }: { list: { name: string; text: string }[] }) {
  return list.length ? <section className="vals"><h2>What I Value</h2>{list.map((v) => <article key={v.name}><h3>{v.name}</h3><p>{v.text}</p></article>)}</section> : null;
}
export function Builds({ list, own }: { list: Project[]; own?: Words["projects"] }) {
  return list.length ? <section className="own2"><h2>What I Build On My Own Time</h2><div>{list.map((p) => worded(p, own)).map((x) => <div key={x.key}><h3>{x.title}</h3>{x.line && <p>{x.line}</p>}{x.who && <p className="dim">{x.who}</p>}</div>)}</div></section> : null;
}
