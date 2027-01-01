import { useState } from "react";
import { useApp } from "../app-context.ts";
import { addDays, mentioned, monday, plural, short, today, type Deal } from "../data.ts";
import { PageHead } from "../shell/Head.tsx";
import { Chart, press } from "./Chart.tsx";
import { Years, yearsOf } from "./Deals.tsx";
import { ifWon, byYear, closedOn, daysBetween, has, named, numbers, RATES_FROM, spell, standing, usd, wins, type Period } from "./logic.ts";
import { Closed, Povs } from "./Losses.tsx";
import { Moves, Sizes } from "./Moves.tsx";
import { BestWins, EveryWin, PastPeriod, WinRate } from "./Wins.tsx";

const LEAD = "Your progress to quota, what your wins share, and where your weeks go.";

export function Dashboard() {
  const { s, open } = useApp();
  const [p, setP] = useState<Period>("Year"), [year, setYear] = useState<number | null>(Number(today().slice(0, 4))), [ifs, setIfs] = useState<string[]>([]);
  const now = today(), target = s.targets.find((t) => t.year === year)?.target ?? null, n = numbers(s.deals, year, p, target, now, s.past), whole = p === "Year", show = (d: Deal) => open({ t: "deal", id: d.id });
  const canAsk = whole && year === Number(now.slice(0, 4)), extra = canAsk ? n.open.filter((d) => ifs.includes(d.id)).reduce((t, d) => t + ifWon(d, s.uplifts, now), 0) : 0, total = n.total + extra, gap = n.goal === null ? null : n.goal - n.total;
  const cover = gap === null ? 0 : n.open.filter((d) => ifWon(d, s.uplifts, now) >= gap).length;
  const years = byYear(s.deals, s.past), all = year === null, only = !n.pool.length && n.past.length > 0;
  if (!s.deals.length && !years.length) return <PageHead title="Dashboard" lead={LEAD} help="dashboard" more={<button className="btn q" onClick={() => open({ t: "target" })}>Quota and uplift</button>} main={<button className="btn" onClick={() => open({ t: "new-deal" })}>Add a deal</button>} />;
  // Open deals first, then the latest to close.
  const rows = [...n.pool.map((d) => ({ id: d.id, name: d.name, size: d.outcome === "lost" ? null : d.size, result: standing(d), on: closedOn(d) })), ...n.past.map((d) => ({ id: d.id, name: d.name, size: d.size, result: "Closed won", on: d.on })), ...s.lost.filter((d) => d.on >= n.from && d.on <= n.to).map((d) => ({ id: d.id, name: d.name, size: null, result: "Closed lost", on: d.on }))].sort((a, b) => (b.on ?? "9").localeCompare(a.on ?? "9"));
  const Row = ({ t, l }: { t: string; l: Deal[] }) => <div className="vs"><b>{t}</b><div className="dots">{[...l].sort((a, b) => b.outcome.localeCompare(a.outcome)).map((d) => <button key={d.id} className={`dot ${d.outcome}`} aria-label={`${d.name}, ${d.outcome}`} data-tip={`${d.name}\n${d.outcome === "lost" ? "Lost" : `${usd(d.size)}, won`}`} onClick={() => show(d)}><i /></button>)}{l.length ? <span>{wins(l)} of {l.length} won</span> : <span className="dim" style={{ margin: 0 }}>None</span>}</div></div>;
  return <><PageHead title="Dashboard" lead={LEAD} help="dashboard" more={<button className="btn q" onClick={() => open({ t: "target" })}>Quota and uplift</button>} main={<button className="btn" onClick={() => open({ t: "new-deal" })}>Add a deal</button>} views={<><Years years={yearsOf(s.deals, [...s.targets.map((t) => t.year), ...years.map((y) => y.year), ...s.lost.map((d) => Number(d.on.slice(0, 4)))])} year={year} set={setYear} all={years.length > 1 ? () => { setYear(null); setP("Year"); setIfs([]); } : undefined} />{!all && <div className="seg">{(["Year", "Q1", "Q2", "Q3", "Q4"] as Period[]).map((x) => <button key={x} aria-pressed={x === p} onClick={() => setP(x)}>{x}</button>)}</div>}</>} />
    <section className="pad"><div className="in">{only || all ? <PastPeriod n={n} year={year} p={p} /> : <div className="dash"><div><div className="big" style={{ color: extra ? "var(--ink)" : "var(--accent)", fontSize: "clamp(76px,10vw,144px)" }}>{usd(total)}</div>
      <p style={{ fontSize: 22, marginTop: 16 }}>{n.goal === null ? `${n.to < now ? "closed" : "closed so far"}. Set a quota to see ${n.to < now ? "how it compared" : "how close you are"}.` : total >= n.goal ? `${usd(total - n.goal)} past a ${usd(n.goal)} quota.` : `${usd(n.goal - total)} short of a ${usd(n.goal)} quota.`}{canAsk && !extra && gap !== null && gap > 0 && cover > 0 && (cover === n.open.length && cover > 1 ? ` Any one of your ${spell(cover).toLowerCase()} open deals would close the gap.` : ` ${spell(cover)} of your open deals ${cover === 1 ? "is" : "are"} big enough to close the gap.`)}</p>
      {n.past.length > 0 && <p className="dim">{plural(n.past.length, "past deal")} {n.past.length === 1 ? "counts" : "count"} here, but {n.past.length === 1 ? "has" : "have"} no steps, so the charts of how deals move leave {n.past.length === 1 ? "it" : "them"} out.</p>}{!whole && n.goal !== null && <p className="dim">A quarter's quota is a quarter of the year's.</p>}
      {canAsk && n.open.length > 0 && <><p style={{ marginTop: 20, fontWeight: 600 }}>What if these close by December 31?</p><div className="ifs">{n.open.map((d) => <button key={d.id} aria-pressed={ifs.includes(d.id)} onClick={() => setIfs(ifs.includes(d.id) ? ifs.filter((x) => x !== d.id) : [...ifs, d.id])}>{d.name} {usd(ifWon(d, s.uplifts, now))}</button>)}</div></>}<dl className="fx"><WinRate n={n} year={year} /></dl></div>
      <Chart height={380} label={`${usd(n.total)} closed`}>{(W) => {
        const top = Math.max(n.goal ?? 0, total, 1) * 1.12, H = 380, R = extra ? 74 : 10, x = (d: string) => 4 + ((W - 4 - R) * daysBetween(n.from, d)) / daysBetween(n.from, n.to), y = (v: number) => H - 30 - ((H - 60) * v) / top, end = n.to < now ? n.to : now < n.from ? n.from : now;
        let run = 0, path = `M${x(n.from)} ${y(0)}`; const dots = n.signed.map(({ d, on, t }) => { run += d.size; path += `H${x(on)}V${y(run)}`; return { d, on, t, x: x(on), y: y(run), run }; });
        const months = Array.from({ length: whole ? 12 : 3 }, (_, i) => `${year}-${String(Number(n.from.slice(5, 7)) + i).padStart(2, "0")}-01`);
        return <><path d={`${path}H${Math.max(x(end), dots.at(-1)?.x ?? 0)}V${y(0)}Z`} fill="var(--accent)" fillOpacity=".3" />{n.goal !== null && <><path d={`M${x(n.from)} ${y(0)}L${x(n.to)} ${y(n.goal)}`} stroke="var(--ink)" strokeOpacity=".6" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" /><path d={`M${x(n.from)} ${y(n.goal)}H${x(n.to)}`} stroke="var(--ink)" strokeWidth="2" /><text className="v" x={x(n.from)} y={y(n.goal) - 9}>Quota {usd(n.goal)}</text><text x={x(n.from) + (x(n.to) - x(n.from)) * 0.3} y={y(n.goal * 0.3) - 16} textAnchor="end">Even pace</text></>}
          {extra > 0 && <><rect x={W - 58} y={y(total)} width="26" height={y(n.total) - y(total)} fill="var(--mute)" rx="3" /><rect x={W - 58} y={y(n.total) + 2} width="26" height={Math.max(0, y(0) - y(n.total) - 2)} fill="var(--accent)" /><text className="v" x={W - 45} y={y(total) - 9} textAnchor="middle">{usd(total)}</text></>}
          {dots.map((q) => <g key={q.d.id} aria-label={q.d.name} data-tip={`${q.d.name}, ${usd(q.d.size)}\n${short(q.on)}, total ${usd(q.run)}`} {...press(() => open({ t: q.t, id: q.d.id }))}><circle cx={q.x} cy={q.y} r="17" fill="transparent" /><circle cx={q.x} cy={q.y} r="7" fill="var(--ink)" stroke="var(--bg)" strokeWidth="3" /></g>)}
          {months.map((m, i) => (W < 520 && whole && i % 3 ? null : <text key={m} x={x(m)} y={H - 6}>{new Date(`${m}T12:00:00`).toLocaleDateString("en-US", { month: "short" })}</text>))}</>;
      }}</Chart></div>}</div></section>
    <Closed key={`${year}${p}`} n={n} year={year} p={p} />
    <Povs n={n} year={year} p={p} />
    <Sizes n={n} />
    {(only || all) && <BestWins list={n.signed.map(({ d, on, t }) => ({ id: d.id, name: d.name, size: d.size, type: d.type, on, t }))} when={all ? `Since ${n.signed[0].on.slice(0, 4)}` : whole ? `Of ${year}` : `In ${p} ${year}`} />}
    {!all && <EveryWin year={year} pick={(y) => { setYear(y); setP("Year"); setIfs([]); scrollTo(0, 0); }} />}
    {only ? <section className="pad" style={{ paddingBottom: 0 }}><p className="in dim">These are past deals, with only a close date. Time to close needs each deal's steps, so it starts with the deals you track.{n.to < RATES_FROM && ` Win rates start in ${RATES_FROM.slice(0, 4)}, the first year with your losses.`}</p></section> : <><Moves n={n} />
    <section className="pad" style={{ background: "var(--panel)" }}><div className="in"><h2>What Your Wins Have In Common</h2><p className="lead">{n.closed.length ? "Each dot is a closed deal." : "Nothing closed in this period yet."}{n.closed.length > 0 && n.closed.length < 20 ? " These are small numbers, so read them as clues." : ""}</p>
      <div className="key" style={{ margin: "18px 0 10px" }}><span><i />Won</span><span><i className="l" />Lost</span></div><Row t="Ran a POV" l={n.closed.filter((d) => has(d, "pov_start") || has(d, "pov_end"))} /><Row t="New customer" l={n.closed.filter((d) => d.type === "new_logo")} /><Row t="Existing customer" l={n.closed.filter((d) => d.type !== "new_logo")} /></div></section></>}
    <section className="pad"><div className="in g2">
      <Weeks /><details key={String(all)} open={all} style={{ gridColumn: "1/-1" }}><summary>See these deals as a table</summary><div style={{ overflowX: "auto" }}><table><thead><tr><th>Deal</th><th>Size</th><th>Result</th>{all && <th>Closed</th>}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.size !== null && usd(r.size)}</td><td>{r.result}</td>{all && <td>{r.on && new Date(`${r.on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>}</tr>)}</tbody></table></div></details></div></section></>;
}

/** Sorted by what each entry mentions, so there's nothing extra to fill in. */
function Weeks() {
  const { s } = useApp();
  const now = monday(today()), weeks = Array.from({ length: 12 }, (_, i) => addDays(now, (i - 11) * 7)), notes = s.notes.filter((n) => !n.hidden_at && n.entry_date >= weeks[0]);
  const kept = new Set(s.accomplishments.map((a) => a.journal_entry_id)), kinds: [string, (t: (typeof notes)[number]) => boolean][] = [["Deals", (t) => s.deals.some((d) => named(t.raw_text, d))], ["People", (t) => mentioned(t.raw_text, s.people).length > 0], ["Career bullets", (t) => kept.has(t.id)], ["All entries", () => true]];
  if (!notes.length) return null;
  return <div style={{ gridColumn: "1/-1" }}><h2>Where Your Weeks Went</h2><p className="dim">The last 12 weeks of your journal, by what each entry mentions. One entry can count in more than one row. Pick a circle to open that week.</p>
    <Chart height={260} label="Journal entries by week">{(W) => { const L = W < 520 ? 108 : 150, x = (i: number) => L + ((W - L - 20) * (i + 0.5)) / 12; return <>{kinds.map(([t, f], r) => <g key={t}><text className="v" x="0" y={r * 54 + 34}>{t}</text><path d={`M${L} ${r * 54 + 28}H${W}`} stroke="var(--line)" />{weeks.map((w, i) => { const k = notes.filter((n) => n.entry_date >= w && n.entry_date <= addDays(w, 6) && f(n)).length; return k > 0 && <g key={w} aria-label={`${t}, week of ${short(w)}, ${k}`} data-tip={`Week of ${short(w)}\n${t}: ${k}`} {...press(() => { location.hash = `journal/week/${w}`; })}><circle cx={x(i)} cy={r * 54 + 28} r={Math.min(24, 6 + k * 3.5, (W - L) / 24)} fill="var(--accent)" /></g>; })}</g>)}{weeks.map((w, i) => (W < 760 && i % 4 ? null : <text key={w} x={x(i)} y="244" textAnchor="middle">{short(w).replace(/, \d{4}$/, "")}</text>))}</>; }}</Chart></div>;
}
