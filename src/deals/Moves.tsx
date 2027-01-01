import { useState } from "react";
import { useApp } from "../app-context.ts";
import { monday, plural, short, today, type Deal } from "../data.ts";
import { Chart, press } from "./Chart.tsx";
import { averageName, averageSize, begin, daysBetween, GROUPS, inMonths, last, MONTH, monthsInto, monthSpan, povDays, sizeSteps, stageName, startOf, usd, type numbers } from "./logic.ts";

type N = ReturnType<typeof numbers>;
type Groups = [string, Deal[], ((d: Deal) => string)?][];

/** The deals behind a number. */
export function DealList({ title, groups }: { title: string; groups: Groups }) {
  const { open } = useApp();
  return <><h2>{title}</h2>{groups.filter(([, l]) => l.length).map(([t, l, say]) => <div key={t}><h3>{t}: {l.length}</h3>{l.map((d) => <button key={d.id} className="li" onClick={() => open({ t: "deal", id: d.id })}><span><b>{d.name}</b><small>{stageName(last(d).stage)}, {short(last(d).on)}</small></span><b>{say ? say(d) : d.outcome === "lost" ? "" : usd(d.size)}</b></button>)}</div>)}
    {!groups.some(([, l]) => l.length) && <p className="mt">No deals here yet.</p>}</>;
}

export function Moves({ n }: { n: N }) {
  const { open } = useApp();
  const show = (title: string, groups: Groups) => open({ t: "deal-list", title, groups }), days = (d: Deal) => plural(daysBetween(begin(d), last(d).on), "day"), lengths = n.finished.map(povDays);
  const Pair = ({ t, k, say, wait, names }: { t: string; k: N["demo"]; say: string; wait: string; names: [string, string, string] }) => { const quiet = k.no.filter((d) => d.went_quiet).length; return <button className="mq" onClick={() => show(t, [[names[0], k.yes], [names[1], k.waiting], [names[2], k.no]])}><h3>{t}</h3><b>{k.yes.length + k.no.length ? `${k.yes.length} of ${k.yes.length + k.no.length}` : "None yet"}</b><i className="mdots" aria-hidden="true">{k.yes.map((d) => <i key={d.id} />)}{k.waiting.map((d) => <i key={d.id} className="o" />)}{k.no.map((d) => <i key={d.id} className="l" />)}</i>{k.yes.length + k.no.length > 0 && <span>{say}</span>}{k.waiting.length > 0 && <small>{k.waiting.length} still {wait}, so not counted yet.</small>}{quiet > 0 && <small>{quiet} of the {k.no.length} that {k.no.length === 1 ? "was" : "were"} lost went quiet.</small>}</button>; };
  return <section className="pad" style={{ background: "var(--panel)" }}><div className="in"><h2>How Your Deals Move</h2>
    {n.average === null ? <p className="lead">Record at least two steps on a won deal to see how long wins take.</p> : <><div className="mday"><button onClick={() => show("Time to close", [["Wins", n.timed.map((x) => x.d), days]])}>{plural(n.average, "day")}</button><span>from start to close, on average across {plural(n.timed.length, "win")}.</span></div>
      <div className="mbar" aria-hidden="true">{n.spent.map((k, i) => k > 0 && <i key={GROUPS[i]} style={{ flexGrow: k }} />)}</div><div className="mlab">{n.spent.map((k, i) => k > 0 && <div key={GROUPS[i]} style={{ flexGrow: k }}><b>{plural(k, "day")}</b><span>{GROUPS[i]}{i === 2 ? ": exec review and negotiation" : ""}</span></div>)}</div></>}
    <div className="mqs"><Pair t="Past the first demo" k={n.demo} say="deals moved on to a workshop, POV or validation." wait="waiting" names={["Moved on", "Waiting", "Stopped there"]} />
      <Pair t="POVs that led to a win" k={n.pov} say="closed deals with a POV were won." wait="open" names={["Won", "Still open", "Lost"]} />
      <button className="mq" onClick={() => show("How long POVs ran", [["Finished POVs", n.finished, (d) => plural(povDays(d), "day")]])}><h3>How Long POVs Run</h3><b>{lengths.length ? plural(Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length), "day") : "None yet"}</b><span>{lengths.length ? `on average, across ${plural(lengths.length, "finished POV")}.` : "No POV has a start and a finish in this period."}</span>{lengths.length > 1 && <small>Shortest {plural(Math.min(...lengths), "day")}, longest {plural(Math.max(...lengths), "day")}.</small>}</button></div>
    <div className="key" style={{ marginTop: 22 }}><span><i />Yes</span><span><i className="l" />No</span><span><i className="o" />Not decided yet</span></div></div></section>;
}

const NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
type Dot = { id: string; t: "deal" | "past"; name: string; size: number; outcome: Deal["outcome"]; v: number; say: string };
/** Only wins and open deals: a loss would show its contract value by where it sat. Size against time, in two views: the month a deal closed, or its length in months, from its start date to its close date. Past deals have only a close date, so they only fit the first. */
export function Sizes({ n }: { n: N }) {
  const { open } = useApp(), [pick, setPick] = useState<"closed" | "length">(), by = pick ?? (n.past.length ? "closed" : "length");
  const pool = n.pool.filter((d) => d.outcome !== "lost"), now = today(), week = monday(now), took = (from: string, to: string) => Math.max(0, daysBetween(from, to));
  const sizes = n.signed.map((x) => x.d.size).sort((a, b) => a - b), average = averageSize(n.signed.map((x) => x.d));
  const { first, months } = monthSpan(n.from, n.to, [...n.won.map((d) => last(d).on), ...n.past.map((d) => d.on!), ...(n.open.length ? [now] : [])]);
  const deal = (d: Deal) => ({ id: d.id, t: "deal" as const, name: d.name, size: d.size, outcome: d.outcome });
  const list: Dot[] = by === "closed"
    ? [...pool.map((d) => ({ ...deal(d), v: monthsInto(first, d.outcome === "open" ? now : last(d).on), say: d.outcome === "open" ? "still open" : `${d.outcome} ${short(last(d).on)}` })), ...n.past.map((d) => ({ id: d.id, t: "past" as const, name: d.name, size: d.size, outcome: "won" as const, v: monthsInto(first, d.on!), say: `won ${short(d.on!)}` }))]
    : pool.filter(startOf).map((d) => { const days = took(begin(d), d.outcome === "open" ? week : last(d).on); return { ...deal(d), v: days / MONTH, say: `${d.outcome === "open" ? "open for" : `${d.outcome} after`} ${inMonths(days)}` }; });
  // The biggest go first, so they get their names and the small ones stay on top.
  list.sort((a, b) => b.size - a.size);
  const left = pool.length + n.past.length - list.length, { step, rows, row } = sizeSteps(list.map((d) => d.size)), H = rows * row, cols = by === "closed" ? months : Math.max(3, Math.floor(Math.max(0, ...list.map((d) => d.v))) + 1);
  if (!pool.length && !n.past.length) return null;
  return <section className="pad"><div className="in"><div className="jh" style={{ marginBottom: 0 }}><div><h2>Deal Size And Timing</h2><p className="lead">{sizes.length ? `${average ? `Your ${averageName(n.signed.map((x) => x.d)).toLowerCase()} is ${usd(average)}. ` : ""}The biggest is ${usd(sizes.at(-1)!)}.` : "No wins in this period yet."}</p></div>
    <div className="seg">{([["closed", "Month closed"], ["length", "Deal length"]] as const).map(([k, t]) => <button key={k} aria-pressed={k === by} onClick={() => setPick(k)}>{t}</button>)}</div></div>
    {list.length > 0 && <div style={{ marginTop: 26 }}><Chart height={H + 76} label={by === "closed" ? "Deal size by the month it closed" : "Deal size by deal length in months"}>{(W) => {
      const wide = W >= 700, many = list.length > 25, r = many ? (wide ? 7.5 : 6) : wide ? 10 : 9, x0 = 66, per = (W - x0 - (wide ? (by === "length" ? 110 : 40) : 12)) / cols, x = (v: number) => x0 + per * v, y = (v: number) => 14 + H - (v / step) * row, at = list.map((d) => [x(d.v), y(d.size)]), put: number[][] = [];
      const everyRow = [1, 2, 5, 10].find((k) => k * row >= 24) ?? 10, every = [1, 3, 6, 12].find((k) => k * per >= 38) ?? 12;
      // A name goes on whichever side of its dot is free. With no free side, it shows on hover and tap.
      const name = (d: Dot, i: number) => { const [cx, cy] = at[i], w = d.name.length * 8.2, g = r + 7; for (const [a, X, Y] of [["start", cx + g, cy + 5], ["end", cx - g, cy + 5], ["middle", cx, cy - g], ["middle", cx, cy + g + 10]] as const) { const l = a === "start" ? X : a === "end" ? X - w : X - w / 2, b = [l - 3, Y - 15, l + w + 3, Y + 4]; if (b[0] < x0 || b[2] > W || b[3] > y(0) || put.some((p) => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]) || at.some(([p, q], j) => j !== i && p + r + 3 > b[0] && p - r - 3 < b[2] && q + r + 3 > b[1] && q - r - 3 < b[3])) continue; put.push(b); return <text className={`nm ${d.outcome}`} x={X} y={Y} textAnchor={a}>{d.name}</text>; } return null; };
      return <>{Array.from({ length: rows + 1 }, (_, i) => <g key={i}><path d={`M${x0} ${y(i * step)}H${W}`} stroke={i ? "var(--line)" : "var(--mute)"} />{i % everyRow === 0 && <text x={x0 - 10} y={y(i * step) + 5} textAnchor="end">{usd(i * step)}</text>}</g>)}
        {by === "closed" ? Array.from({ length: months }, (_, i) => { const m = (Number(first.slice(5, 7)) - 1 + i) % 12, year = Number(first.slice(0, 4)) + Math.floor((Number(first.slice(5, 7)) - 1 + i) / 12), said = m % every === 0; return <g key={i}><path d={`M${x(i)} ${y(0)}v${m === 0 ? 14 : 7}`} stroke="var(--mute)" />{said && <text x={x(i) + 4} y={y(0) + 27}>{NAMES[m]}</text>}{months > 12 && (m === 0 || (i === 0 && m < 9)) && <text className="nm" x={x(i) + 4} y={y(0) + 52}>{year}</text>}</g>; })
          : <>{Array.from({ length: cols + 1 }, (_, m) => (cols > 12 && m % 3 ? null : <g key={m}><path d={`M${x(m)} ${y(0)}v7`} stroke="var(--mute)" /><text x={x(m)} y={y(0) + 27} textAnchor="middle">{m}</text></g>))}<text className="nm" x={(x(0) + x(cols)) / 2} y={y(0) + 56} textAnchor="middle">Deal Length (months)</text></>}
        {list.map((d, i) => <g key={d.id} className="sz" aria-label={`${d.name}, ${usd(d.size)}, ${d.say}`} data-tip={`${d.name}\n${usd(d.size)}, ${d.say}`} {...press(() => open({ t: d.t, id: d.id }))}><circle cx={at[i][0]} cy={at[i][1]} r={many ? 12 : 22} fill="transparent" /><circle className={d.outcome} cx={at[i][0]} cy={at[i][1]} r={d.outcome === "open" ? r * 0.7 : r} />{wide && name(d, i)}</g>)}</>;
    }}</Chart></div>}
    <div className="key thin" style={{ marginTop: 22 }}><span><i />Won</span><span><i className="o" />Open</span></div>
    {left > 0 && <p className="dim" style={{ marginTop: 10 }}>{plural(left, "win")} {left === 1 ? "isn't" : "aren't"} shown here, because {left === 1 ? "it has" : "they have"} a close date but no start date.</p>}</div></section>;
}
