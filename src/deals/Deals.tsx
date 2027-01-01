import { useState } from "react";
import { useApp } from "../app-context.ts";
import { addDays, api, plural, short, today, type Deal } from "../data.ts";
import { PageHead } from "../shell/Head.tsx";
import { PastYears } from "./Wins.tsx";
import { askNow, begin, daysBetween, GROUPS, last, reached, spell, stageName, usd, wins } from "./logic.ts";

const COLOR = { won: "var(--good)", open: "var(--mute)", lost: "var(--bad)" };
export function Years({ years, year, set, all }: { years: number[]; year: number | null; set: (y: number) => void; all?: () => void }) {
  return years.length < 2 ? null : <div className="seg">{all && <button aria-pressed={year === null} onClick={all}>All years</button>}{years.map((y) => <button key={y} aria-pressed={y === year} onClick={() => set(y)}>{y}</button>)}</div>;
}
export const yearsOf = (deals: Deal[], extra: number[] = []) => [...new Set([Number(today().slice(0, 4)), ...extra, ...deals.flatMap((d) => d.steps.map((x) => Number(x.on.slice(0, 4))))])].sort();

function Card({ d, now }: { d: Deal; now: string }) {
  const { open } = useApp(), quiet = daysBetween(last(d).on, now);
  return <button className={`cd ${d.outcome}`} onClick={() => open({ t: "deal", id: d.id })}>{d.outcome !== "lost" && <b>{usd(d.size)}</b>}<h3>{d.name}</h3>{d.product && <span>{d.product}</span>}<span className="on">{stageName(last(d).stage)}{d.went_quiet ? ", went quiet" : ""}, {short(last(d).on)}</span>{d.lost_reason && !d.went_quiet && <span>{d.lost_reason}</span>}{d.outcome === "open" && quiet > 21 && <span className="nx warn">Quiet for {quiet} days</span>}</button>;
}

/** The question for a deal that hasn't moved since its demo. Every answer can be undone. */
export function Heard({ d, onError }: { d: Deal; onError: (e: string) => void }) {
  const { open, run } = useApp(), now = today(), weeks = Math.floor(daysBetween(last(d).on, now) / 7), fail = (e: Error) => onError(e.message);
  const later = (days: number, said: string) => run(() => api("PUT", `deals/${d.id}/ask-again`, { on: addDays(now, days) }), said, () => api("PUT", `deals/${d.id}/ask-again`, { on: d.ask_again_on })).catch(fail);
  return <div className="heard"><div><h3>Have you heard from <button className="lk" onClick={() => open({ t: "deal", id: d.id })}>{d.name}</button>?</h3><p>The demo was {plural(weeks, "week")} ago, and nothing has been logged since.</p></div>
    <div className="row"><button className="btn" onClick={() => later(28, "Good. You'll be asked again in 4 weeks if nothing changes")}>Yes, still talking</button><button className="btn q" onClick={() => later(7, "You'll be asked again in a week")}>Not yet</button><button className="btn q" onClick={() => run(() => api("POST", `deals/${d.id}/steps`, { stage: "lost", on: now, went_quiet: true }), "Closed as lost, went quiet", () => api("DELETE", `deals/${d.id}/steps/last`)).catch(fail)}>No, close it as lost</button></div></div>;
}

export function Deals() {
  const { s, open } = useApp();
  const [error, setError] = useState(""), [filter, setFilter] = useState("All"), [year, setYear] = useState(Number(today().slice(0, 4)));
  const active = s.deals.filter((d) => d.outcome === "open").sort((a, b) => last(b).on.localeCompare(last(a).on)), a = `${year}-01-01`, z = `${year}-12-31`, now = today();
  const list = s.deals.filter((d) => (filter === "All" || d.outcome === filter.toLowerCase()) && begin(d) <= z && (d.outcome === "open" ? now : last(d).on) >= a).sort((x, y) => begin(x).localeCompare(begin(y)));
  const shut = s.deals.filter((d) => d.outcome !== "open" && last(d).on.slice(0, 4) === now.slice(0, 4)).sort((x, y) => last(y).on.localeCompare(last(x).on));
  const pos = (on: string) => Math.min(100, Math.max(0, (daysBetween(a, on) / 365) * 100)), inYear = (on: string) => on >= a && on <= z;
  return <><PageHead title="Deals" lead={active.length ? `${spell(active.length)} deal${active.length === 1 ? "" : "s"} in play, worth ${usd(active.reduce((t, d) => t + d.size, 0))}.` : s.deals.length ? "No deals in play." : "Add each deal with a description of its customer, its size and latest step. Your dashboard builds itself."} help="deals" more={<><button className="btn q" onClick={() => open({ t: "bring-file" })}>Bring a file</button><button className="btn q" onClick={() => open({ t: "past-deals" })}>Add past deals</button></>} main={<button className="btn" onClick={() => open({ t: "new-deal" })}>Add a deal</button>} />
    {(s.deals.length > 0 || error) && <section className="pad"><div className="in">{active.filter((d) => askNow(d, now)).map((d) => <Heard key={d.id} d={d} onError={setError} />)}{error && <p className="error" role="alert">{error}</p>}
    {s.deals.length > 0 && <div className="bd">{GROUPS.map((t, i) => { const l = i === 3 ? shut : active.filter((d) => reached(d.steps) === i); return <div key={t}><header><h2>{t}</h2>{i === 2 && <span>Exec review and negotiation</span>}<span>{i === 3 ? `${wins(shut)} won, ${shut.length - wins(shut)} lost in ${now.slice(0, 4)}` : l.length ? `${plural(l.length, "deal")}, ${usd(l.reduce((n, d) => n + d.size, 0))}` : "None right now"}</span></header>
      {(i === 3 ? l.slice(0, 4) : l).map((d) => <Card key={d.id} d={d} now={now} />)}{i === 3 && l.length > 4 && <button className="lk" style={{ marginTop: 14, minHeight: 44 }} onClick={() => { setYear(Number(now.slice(0, 4))); setFilter("All"); document.getElementById("moved")?.scrollIntoView(); }}>See all {l.length} below</button>}</div>; })}</div>}</div></section>}
    {s.deals.length > 0 && <section className="pad" style={{ paddingTop: 0 }}><div className="in"><div className="jh" style={{ marginBottom: 0 }}><h2 id="moved">How Every Deal Moved</h2><div className="row"><Years years={yearsOf(s.deals)} year={year} set={setYear} /><div className="seg">{["All", "Won", "Open", "Lost"].map((f) => <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>)}</div></div></div>
      <div className="key" style={{ marginTop: 12 }}><span><i />Won</span><span><i className="o" />Open</span><span><i className="l" />Lost</span><span><i className="p" />POV running</span></div>
      <div className="mon"><span /><div>{"JFMAMJJASOND".split("").map((m, i) => <span key={i} className="m1">{m}</span>)}</div><span /></div>
      {list.map((d) => { const end = d.outcome === "open" ? now : last(d).on, l = pos(begin(d)), r = pos(end), t0 = d.steps.find((x) => x.stage === "pov_start"), t1 = d.steps.find((x) => x.stage === "pov_end"), te = t1?.on ?? end; return <button key={d.id} className="lane" onClick={() => open({ t: "deal", id: d.id })}><b>{d.name}</b><span className="tr"><i style={{ left: `${l}%`, width: `${r - l}%`, background: COLOR[d.outcome] }} />{t0 && <s style={{ left: `${pos(t0.on)}%`, width: `${pos(te) - pos(t0.on)}%` }} />}{d.steps.filter((x) => inYear(x.on)).map((x) => <u key={x.stage} style={{ left: `${pos(x.on)}%`, borderColor: COLOR[d.outcome] }} data-tip={`${stageName(x.stage)}\n${short(x.on)}`} />)}</span><span className="m">{d.outcome !== "lost" && <b>{usd(d.size)}</b>} <span className="dim">{d.outcome[0].toUpperCase() + d.outcome.slice(1)}</span></span></button>; })}
      {!list.length && <p className="lead dim">No deals match.</p>}</div></section>}
    {s.past.length > 0 && <PastYears />}</>;
}
