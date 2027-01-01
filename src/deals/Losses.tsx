import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Field } from "../career/Forms.tsx";
import { reads } from "../career/years.ts";
import { api, headline, plural, short, today, type Loss } from "../data.ts";
import { Crew } from "./crew.tsx";
import { roleOn } from "./forms.tsx";
import { DESCRIBE, byReason, closedDeals, named, NO_REASON, RATES_FROM, povResults, povSays, REASONS, type numbers, type Period, type Shut } from "./logic.ts";
import { OnTheList } from "./past.tsx";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const dayOf = (on: string, year: boolean) => new Date(`${on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year && { year: "numeric" }) });

/** Every closed deal in a period, two ways: all of them by name, or the losses by reason. A loss never shows its contract value. */
export function Closed({ n, year, p }: { n: ReturnType<typeof numbers>; year: number | null; p: Period }) {
  const { s } = useApp(), [view, setView] = useState<"all" | "why">("all"), list = closedDeals(s, n.from, n.to), lost = list.filter((d) => !d.won);
  if (!list.length) return null;
  const when = year === null ? `since ${list[0].on.slice(0, 4)}` : p === "Year" ? `in ${year}` : `in ${p} ${year}`;
  const kept = lost.filter((d) => d.reason === "Kept existing solution" || d.reason === "Homegrown solution").length, rival = lost.filter((d) => d.reason === "Lost to a competitor").length;
  const say = view === "all" ? `${list.length - lost.length} won${lost.length ? ` and ${lost.length} lost` : ""} ${when}. Pick any deal to open it.${lost.length ? "" : " No losses are recorded."}`
    : !lost.length ? `No losses are recorded ${when}.` : `${kept ? `${kept} of ${lost.length} stayed with something they already had or built.` : `${plural(lost.length, "loss", "losses")} ${when}.`}${rival ? ` ${rival} newly chose a competitor.` : ""}`;
  return <section className="pad" id="closed"><div className="in"><div className="jh" style={{ marginBottom: 0 }}><div><h2>{view === "all" ? "Every Deal You Closed" : "Why Deals Were Lost"}</h2><p className="lead">{say}</p></div>
    <div className="seg">{([["all", "Every deal"], ["why", "Losses by reason"]] as const).map(([k, t]) => <button key={k} aria-pressed={k === view} onClick={() => setView(k)}>{t}</button>)}</div></div>
    {view === "all" ? <Together list={list} year={year} p={p} /> : lost.length > 0 && <Why list={lost} years={year === null} />}</div></section>;
}

/** Wins above the line, losses below, in the quarter each one closed. A single quarter splits by month, and all years by year. */
function Together({ list, year, p }: { list: Shut[]; year: number | null; p: Period }) {
  const { open } = useApp(), first = Number(list[0].on.slice(0, 4)), month = (d: Shut) => Number(d.on.slice(5, 7)) - 1, q = p === "Year" ? 0 : (Number(p[1]) - 1) * 3;
  const cols: [string, Shut[]][] = year === null ? Array.from({ length: Number(list.at(-1)!.on.slice(0, 4)) - first + 1 }, (_, i) => [String(first + i), list.filter((d) => Number(d.on.slice(0, 4)) === first + i)])
    : p === "Year" ? [1, 2, 3, 4].map((k) => [`Q${k}`, list.filter((d) => Math.floor(month(d) / 3) + 1 === k)]) : [0, 1, 2].map((i) => [MONTHS[q + i], list.filter((d) => month(d) === q + i)]);
  const Tile = ({ d }: { d: Shut }) => <button className={d.won ? "won" : "lost"} aria-label={`${d.name}, ${d.won ? "won" : "lost"} ${short(d.on)}`} data-tip={`${d.name}\n${d.won ? "Won" : "Lost"} ${short(d.on)}${d.won || d.reason === NO_REASON ? "" : `\n${d.reason}`}`} onClick={() => open({ t: d.t, id: d.id })}>{d.name}</button>;
  return <><div className="key" style={{ marginTop: 16 }}><span><i />Won</span><span><i className="l" />Lost</span></div>
    <div className="shut" style={{ gridTemplateColumns: `repeat(${cols.length},minmax(0,1fr))` }}>{cols.map(([t, l]) => { const won = l.filter((d) => d.won).reverse(), lost = l.filter((d) => !d.won); return <div key={t} className="shc"><div className="shw">{won.map((d) => <Tile key={d.id} d={d} />)}</div><div className="shh"><h3>{t}</h3><span>{won.length} won</span><span>{lost.length || year !== null ? `${lost.length} lost` : "No losses recorded"}</span></div><div className="shl">{lost.map((d) => <Tile key={d.id} d={d} />)}</div></div>; })}</div></>;
}

/** Reasons on the left, and the losses behind the chosen one beside it. On a phone they open under it. */
function Why({ list, years }: { list: Shut[]; years: boolean }) {
  const { open } = useApp(), reasons = byReason(list), [pick, setPick] = useState(reasons[0][0]);
  const Tales = ({ l }: { l: Shut[] }) => <>{l.map((d) => <button key={d.id} className="tale" onClick={() => open({ t: d.t, id: d.id })}><span><b>{d.name}</b><time>{dayOf(d.on, years)}</time></span>{d.product && <small>{d.product}</small>}{d.story && <p>{d.story}</p>}</button>)}</>;
  return <div className="why"><div>{reasons.map(([r, l]) => <div key={r}><button className="whr" aria-pressed={r === pick} onClick={() => setPick(r)}><h3>{r}</h3><b>{l.length}</b><i className="mdots" aria-hidden="true">{l.map((d) => <i key={d.id} className="l" />)}</i></button>{r === pick && <div className="whp"><Tales l={l} /></div>}</div>)}</div>
    <div className="whw"><h2>{pick}</h2><Tales l={reasons.find(([r]) => r === pick)?.[1] ?? []} /></div></div>;
}

/** Every POV on a closed deal since RATES_FROM, won or lost. Past deals count here, because each says whether it had one. */
export function Povs({ n, year, p }: { n: ReturnType<typeof numbers>; year: number | null; p: Period }) {
  const { s, open } = useApp(), { won, lost, unsaid } = povResults(s, n.from, n.to), k = won.length + lost.length;
  if (!k) return null;
  const when = year === null ? `since ${RATES_FROM.slice(0, 4)}` : p === "Year" ? `in ${year}` : `in ${p} ${year}`;
  const List = ({ t, l }: { t: string; l: Shut[] }) => <div><h3>{t}</h3>{l.map((d) => <button key={d.id} className={d.won ? "won" : "lost"} onClick={() => open({ t: d.t, id: d.id })}><b>{d.name}</b><small>{[d.won ? d.product : d.reason, dayOf(d.on, year === null)].filter(Boolean).join(" · ")}</small></button>)}{!l.length && <p className="dim">None {when}.</p>}</div>;
  return <section className="pad" id="povs"><div className="in"><h2>POV Success</h2>
    <div className="povs"><div><div className="povn">{won.length} of {k}</div><p><b>{Math.round((won.length / k) * 100)}%</b> success rate</p>{[won, lost].map((l, i) => l.length > 0 && <i key={i} className="mdots" aria-hidden="true">{l.map((d) => <i key={d.id} className={i ? "l" : ""} />)}</i>)}</div><List t={`POV Successes: ${won.length}`} l={won} /><List t={`POV Losses: ${lost.length}`} l={lost} /></div>
    {unsaid > 0 && <p className="dim" style={{ marginTop: 18 }}>{plural(unsaid, "past deal")} {unsaid === 1 ? "doesn't" : "don't"} say whether there was a POV. Open one and pick <b>Edit deal</b> to add it.</p>}</div></section>;
}
/** A yes, a no, or not said yet. */
export const PovPick = ({ value, set }: { value: boolean | null; set: (v: boolean | null) => void }) => <select className="txt" value={value === null ? "" : value ? "yes" : "no"} onChange={(e) => set(e.target.value ? e.target.value === "yes" : null)}><option value="">Not said yet</option><option value="yes">Yes</option><option value="no">No</option></select>;

export const ReasonPick = ({ value, set, label }: { value: string | null; set: (r: string | null) => void; label?: string }) => <select className="txt" aria-label={label} value={value ?? ""} onChange={(e) => set(e.target.value || null)}><option value="">{NO_REASON}</option>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>;

export function LostView({ d }: { d: Loss }) {
  const { s, open } = useApp();
  const bullets = s.accomplishments.filter((a) => a.opportunity_id === d.id), entries = s.notes.filter((n) => !n.hidden_at && named(n.raw_text, d));
  return <><h2 className="acct">{d.name}</h2><div className="amt">{d.lost_reason ?? NO_REASON}</div><p className="dim" style={{ marginTop: 6 }}>{d.product && `${d.product}. `}Lost {short(d.on)}.{d.on >= RATES_FROM && ` It counts in your ${d.on.slice(0, 4)} win rate.`}{povSays(d.pov, d.on, false)}</p>
    {d.learned ? <><h3>What Happened</h3><p className="pre" style={{ fontSize: 20 }}>{d.learned}</p></> : <p style={{ marginTop: 18 }}>What happened? <button className="lk" onClick={() => open({ t: "edit-lost", id: d.id })}>Write it down</button></p>}
    <Crew deal={d.id} name={d.name} />
    <h3>{bullets.length ? "In Your Career" : "Worth A Bullet?"}</h3>{bullets.map((a) => <p key={a.id}><button className="lk" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a)}</button></p>)}{!bullets.length && <button className="lk" onClick={() => open({ t: "edit-accomplishment", from: { opportunity_id: d.id, happened_on: d.on, role_id: roleOn(s.roles, d.on) } })}>Add it as a career bullet</button>}
    {entries.length > 0 && <><h3>From Your Journal</h3>{entries.map((n) => <div key={n.id} className="ent"><time>{short(n.entry_date)}</time><div><button className="lk" onClick={() => open({ t: "note", id: n.id })}>{headline(n)}</button></div></div>)}</>}
    <OnTheList name={d.name} />
    <button className="btn q" style={{ marginTop: 28 }} onClick={() => open({ t: "edit-lost", id: d.id })}>Edit deal</button></>;
}

export function EditLost({ d }: { d: Loss }) {
  const { run, open, close, setDirty } = useApp();
  const [v, setV] = useState({ name: d.name, on: d.on, product: d.product, reason: d.lost_reason, learned: d.learned ?? "", pov: d.pov }), [error, setError] = useState("");
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); };
  return <form onSubmit={(e) => { e.preventDefault(); run(() => api("PUT", `losses/${d.id}`, { ...v, updated_at: d.updated_at }), "Saved").then(() => open({ t: "lost", id: d.id }), (x: Error) => setError(x.message)); }}><h2>Edit Lost Deal</h2>
    <Field label="Customer description" hint={DESCRIBE}><input className="txt" required maxLength={100} value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
    <Field label="Why it was lost"><ReasonPick value={v.reason} set={(reason) => set({ reason })} /></Field>
    <Field label="Was there a POV?"><PovPick value={v.pov} set={(pov) => set({ pov })} /></Field>
    <Field label="Close date"><input className="txt" type="date" required max={today()} value={v.on} onChange={(e) => set({ on: e.target.value })} /></Field>
    <Field label="Product" hint="Put a comma between two."><input className="txt" maxLength={200} value={v.product} onChange={(e) => set({ product: e.target.value })} /></Field>
    <Field label="What happened" hint="Only you see this."><textarea className="txt" rows={6} maxLength={1000} value={v.learned} onChange={(e) => set({ learned: e.target.value })} /></Field>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row" style={{ marginTop: 20 }}><button className="btn">Save</button><button type="button" className="btn q" onClick={() => { if (confirm(`Delete ${d.name}? Any bullet you made from it stays.`)) run(() => api("DELETE", `deals/${d.id}`), "Deal deleted").then(close, (x: Error) => setError(x.message)); }}>Delete deal</button></div></form>;
}
