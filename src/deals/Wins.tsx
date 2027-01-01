import { useState } from "react";
import { useApp } from "../app-context.ts";
import { plural, short, today } from "../data.ts";
import { NamesOn, RowPeople } from "./crew.tsx";
import { Chart, press } from "./Chart.tsx";
import { allWins, averageName, averageSize, band, bandName, byYear, customers, RATES_FROM, usd, winRate, type numbers, type Period, type Win } from "./logic.ts";

type Column = { label: string; from: string; to: string };
const two = (n: number) => String(n).padStart(2, "0"), MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** Whole months, `every` at a time. A column's last day is written as the 31st, which only ever gets compared. */
const spans = (year: number, first: number, count: number, every: number, label: (i: number) => string): Column[] => Array.from({ length: count }, (_, i) => ({ label: label(i), from: `${year}-${two(first + i * every)}-01`, to: `${year}-${two(first + i * every + every - 1)}-31` }));

/** The colors in use, smallest band first, with how many deals each one holds. */
function Sizes({ list }: { list: Win[] }) {
  const n = new Map<number, number>(); for (const w of list) n.set(band(w.size), (n.get(band(w.size)) ?? 0) + 1);
  return <ul className="bands" aria-label="Deal sizes by color">{[...n].sort(([a], [b]) => a - b).map(([b, c]) => <li key={b}><i className={`b${b}`} />{bandName(b)} <span>({c})</span></li>)}</ul>;
}

/** Every win is a block, stacked in the time it closed and as tall as it's worth. Its color is its size band. Big ones can carry their customer's name. */
function Skyline({ list, columns, height, label, names = true }: { list: Win[]; columns: (wide: boolean) => Column[]; height: number; label: string; names?: boolean }) {
  const { open } = useApp();
  return <div><Chart height={height} label={label}>{(W) => {
    const cols = columns(W >= 560).map((c) => { const l = list.filter((w) => w.on >= c.from && w.on <= c.to).sort((a, b) => b.size - a.size); return { ...c, l, total: l.reduce((t, w) => t + w.size, 0) }; });
    const top = Math.max(1, ...cols.map((c) => c.total)), step = W / cols.length, wide = Math.min(step - (step > 60 ? 10 : 4), 190), base = height - 30, k = (base - 30) / top;
    return <><path d={`M0 ${base + 1}H${W}`} stroke="var(--mute)" />{cols.map((c, i) => { let y = base; const x = i * step + (step - wide) / 2, mid = i * step + step / 2; return <g key={c.from}>
      {c.l.map((w) => { const h = Math.max(4, w.size * k), room = Math.floor((wide - 14) / 7.4); y -= h; return <g key={w.id} className={`blk b${band(w.size)}`} aria-label={`${w.name}, ${usd(w.size)}, ${short(w.on)}`} data-tip={`${w.name}\n${usd(w.size)}, ${short(w.on)}`} {...press(() => open({ t: w.t, id: w.id }))}><rect x={x} y={y} width={wide} height={h - 2} rx="2" />{names && h >= 21 && room >= 5 && <text x={x + 8} y={y + Math.min(h / 2 + 4, 19)}>{w.name.length > room ? `${w.name.slice(0, room - 1).trimEnd()}…` : w.name}</text>}</g>; })}
      {c.total > 0 && step > 44 && <text className="v" x={mid} y={y - 9} textAnchor="middle">{usd(c.total)}</text>}<text x={mid} y={height - 7} textAnchor="middle">{c.label}</text></g>; })}</>;
  }}</Chart><Sizes list={list} /></div>;
}

/** The share of closed deals the owner won, with the wins and losses behind it. Hidden for years with no losses recorded. */
export function WinRate({ n, year }: { n: ReturnType<typeof numbers>; year: number | null }) {
  const { s } = useApp(), { won, closed } = winRate(s, n.from, n.to);
  return closed > 0 && <div><dt>Win rate{year === null && ` since ${RATES_FROM.slice(0, 4)}`}</dt><dd>{won} won, {closed - won} lost <b>{Math.round((won / closed) * 100)}%</b></dd></div>;
}

/** The top of the dashboard for a time that holds only past deals, and for all years together. */
export function PastPeriod({ n, year, p }: { n: ReturnType<typeof numbers>; year: number | null; p: Period }) {
  const { open } = useApp(), list = n.signed.map(({ d, on, t }) => ({ id: d.id, name: d.name, size: d.size, type: d.type, on, t })), best = [...list].sort((a, b) => b.size - a.size)[0], who = new Set(list.map((w) => w.name.toLowerCase())).size;
  const first = Number(list[0].on.slice(0, 4)), average = averageSize(n.signed.map((x) => x.d));
  return <div className="dash won"><div><div className="big">{usd(n.total)}</div><p style={{ fontSize: 22, marginTop: 16 }}>won {year === null ? `since ${first}` : p === "Year" ? `in ${year}` : `in ${p} ${year}`}, from {plural(list.length, "win")} with {plural(who, "customer")}{n.goal === null ? "." : n.total >= n.goal ? `, ${usd(n.total - n.goal)} past a ${usd(n.goal)} quota.` : `, ${usd(n.goal - n.total)} short of a ${usd(n.goal)} quota.`}</p>
    <dl className="fx"><div><dt>Biggest win</dt><dd><button className="lk" onClick={() => open({ t: best.t, id: best.id })}>{best.name}</button> <b>{usd(best.size)}</b></dd></div>{average > 0 && <div><dt>{averageName(n.signed.map((x) => x.d))}</dt><dd><b>{usd(average)}</b></dd></div>}<WinRate n={n} year={year} /></dl></div>
    <Skyline list={list} height={440} label={`${plural(list.length, "win")} by ${year === null ? "year" : p === "Year" ? "quarter" : "month"}`} columns={() => (year === null ? Array.from({ length: Number(n.to.slice(0, 4)) - first + 1 }, (_, i) => ({ label: String(first + i), from: `${first + i}-01-01`, to: `${first + i}-12-31` })) : p !== "Year" ? spans(year, Number(n.from.slice(5, 7)), 3, 1, (i) => MONTHS[Number(n.from.slice(5, 7)) - 1 + i]) : spans(year, 1, 4, 3, (i) => `Q${i + 1}`))} /></div>;
}

/** Everything the owner has won. */
export function EveryWin({ year, pick }: { year: number; pick: (y: number) => void }) {
  const { s } = useApp(), list = allWins(s.deals, s.past), years = byYear(s.deals, s.past).reverse(), now = Number(today().slice(0, 4));
  if (years.length < 2) return null;
  const from = years[0].year, all = Array.from({ length: years.at(-1)!.year - from + 1 }, (_, i) => from + i), firstQ = Math.min(...list.filter((w) => w.on.startsWith(String(from))).map((w) => Math.ceil(Number(w.on.slice(5, 7)) / 3)));
  // The empty quarters before the owner's first win are left out.
  const quarters = all.flatMap((y) => spans(y, 1, 4, 3, (i) => (all.length > 3 ? `Q${i + 1}` : `Q${i + 1} ${y}`))).slice(firstQ - 1).filter((c) => c.from <= today());
  return <section className="pad" style={{ background: "var(--panel)" }}><div className="in won"><h2>{usd(list.reduce((t, w) => t + w.size, 0))} Won Since {from}</h2><p className="lead">Each block is a deal, and its color is its size. Pick a year to look closer, or a block to open it.</p>
    <div className="yrt">{years.map((y) => <button key={y.year} aria-pressed={y.year === year} onClick={() => pick(y.year)}><span>{y.year}{y.year === now ? " so far" : ""}</span><b>{usd(y.total)}</b><span>{plural(y.wins, "win")}</span></button>)}</div>
    <Skyline list={list} names={false} height={300} label="Every win by quarter" columns={(wide) => (wide && quarters.length <= 16 ? quarters : all.map((y) => ({ label: String(y), from: `${y}-01-01`, to: `${y}-12-31` })))} /></div></section>;
}

/** The biggest wins in this period, and the customers who came back. */
export function BestWins({ list, when }: { list: Win[]; when: string }) {
  const { s, open } = useApp(), top = [...list].sort((a, b) => b.size - a.size).filter((w) => w.size).slice(0, 8), back = customers(allWins(s.deals, s.past)).filter((c) => c.wins.length > 1).slice(0, 8);
  if (!top.length) return null;
  return <section className="pad"><div className="in g2 won"><div><h2>Biggest Wins {when}</h2><div className="rank">{top.map((w) => <button key={w.id} onClick={() => open({ t: w.t, id: w.id })}><span>{w.name}</span><b>{usd(w.size)}</b><i aria-hidden="true" style={{ width: `${(w.size / top[0].size) * 100}%` }} /></button>)}</div></div>
    {back.length > 0 && <div><h2>Customers Who Came Back</h2><div className="rank">{back.map((c) => <button key={c.name} onClick={() => open({ t: "customer", id: c.name })}><span>{c.name} <small>{plural(c.wins.length, "win")}</small></span><b>{usd(c.total)}</b><i aria-hidden="true" style={{ width: `${(c.total / Math.max(1, back[0].total)) * 100}%` }} /></button>)}</div></div>}</div></section>;
}

/** Every win with one customer. */
export function CustomerView({ name }: { name: string }) {
  const { s, open } = useApp(), c = customers(allWins(s.deals, s.past)).find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!c) return <p className="dim" style={{ paddingTop: 14 }}>This no longer exists.</p>;
  return <><h2 className="acct">{c.name}</h2><div className="amt">{usd(c.total)}</div><p className="dim" style={{ marginTop: 6 }}>{plural(c.wins.length, "win")}</p><div className="mt">{c.wins.map((w) => <button key={w.id} className="li" onClick={() => open({ t: w.t, id: w.id })}><span>{short(w.on)}</span><b>{usd(w.size)}</b></button>)}</div></>;
}

/** Past deals under the year they closed. The ones with no date come last. */
export function PastYears() {
  const { s, open } = useApp(), [by, setBy] = useState<"Newest" | "Biggest">("Newest");
  const years = [...new Set(s.past.map((d) => d.on?.slice(0, 4) ?? ""))].sort().reverse(), dated = s.past.some((d) => d.on);
  return <section className="pad" style={{ paddingTop: s.deals.length ? 0 : 36 }}><div className="in won"><div className="jh" style={{ marginBottom: 0 }}><div><h2>Past Deals</h2><p className="dim" style={{ marginTop: 6 }}>{plural(s.past.length, "win")} worth {usd(s.past.reduce((t, d) => t + d.size, 0))}. {dated ? "Each one counts in its year's total, but not in win rates." : "Add a close date to count one in its year's total."}</p></div>
    <div className="seg">{(["Newest", "Biggest"] as const).map((x) => <button key={x} aria-pressed={x === by} onClick={() => setBy(x)}>{x}</button>)}</div></div>
    {years.map((y, i) => { const l = s.past.filter((d) => (d.on?.slice(0, 4) ?? "") === y).sort((a, b) => (by === "Biggest" ? b.size - a.size : (b.on ?? "").localeCompare(a.on ?? ""))); return <details key={y} className="pyr" open={i === 0}><summary><h3>{y || "No Close Date"}</h3><b>{usd(l.reduce((t, d) => t + d.size, 0))}</b><span className="dim">{plural(l.length, "win")}</span></summary>
      <div className="pg">{l.map((d) => <div key={d.id} className="prow"><button className="past" onClick={() => open({ t: "past", id: d.id })}><span><b>{d.name}</b>{d.pov && <em className="povt">POV</em>}{d.product && <small>{d.product}</small>}<NamesOn deal={d.id} /></span><time>{d.on ? new Date(`${d.on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</time><b>{usd(d.size)}</b></button><RowPeople deal={d.id} name={d.name} /></div>)}</div></details>; })}</div></section>;
}
