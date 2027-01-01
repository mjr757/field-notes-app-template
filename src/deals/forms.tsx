import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Field } from "../career/Forms.tsx";
import { reads } from "../career/years.ts";
import { api, headline, plural, short, today, type Deal, type Stage } from "../data.ts";
import { OnTheList } from "./past.tsx";
import { Crew, crewBody, CrewField, type Fresh } from "./crew.tsx";
import { Money, Term } from "./Money.tsx";
import { settle, UpliftNote, UpliftPick, UpliftRates, type Choice } from "./Uplift.tsx";
import { ReasonPick } from "./Losses.tsx";
import { DESCRIBE, looksNamed, NAMED, amount, begin, closedOn, commas, daysBetween, full, groupOf, GROUPS, last, NO_REASON, readRows, stageName, STAGES, startOf, termSays, typeName, TYPES, named, rateFor, upliftSays, type Row } from "./logic.ts";

/** The job held on a date, so each deal belongs to the right role. */
export const roleOn = (roles: { id: string; start_date: string; end_date: string | null }[], on: string) => (roles.find((r) => r.start_date <= on && (!r.end_date || r.end_date >= on)) ?? roles[0])?.id;
export const NeedRole = () => { const { open } = useApp(); return <><h2>Add A Role First</h2><p>Every deal belongs to the job you had at the time.</p><button className="btn mt" onClick={() => open({ t: "edit-role" })}>Add a role</button></>; };

const Steps = ({ of: list }: { of: typeof STAGES }) => <>{GROUPS.map((g, i) => { const l = list.filter(([k]) => groupOf(k) === i); return l.length > 0 && <optgroup key={g} label={g}>{l.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</optgroup>; })}</>;

export function NewDeal() {
  const { s, run, close, setDirty } = useApp();
  const [v, setV] = useState({ id: crypto.randomUUID(), name: "", product: "", size: "", type: "new_logo", years: null as number | null, stage: "first_meeting", start: "", on: today() }), [who, setWho] = useState({ ids: new Set<string>(), fresh: [] as Fresh[] }), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); }, role = roleOn(s.roles, v.on), company = s.roles.find((r) => r.id === role)?.company.trim() ?? "";
  if (!s.roles.length) return <NeedRole />;
  // Until the owner picks one, an open deal starts at the step being logged. One that already closed started earlier, so the owner has to say.
  const shut = v.stage === "won" || v.stage === "lost";
  const save = () => {
    setBusy(true); setError("");
    run(async () => { await api("POST", "deals", { deals: [{ id: v.id, role_id: role, name: v.name, product: v.product, size: amount(v.size), type: v.type, years: v.years, start: v.start || v.on, steps: [{ stage: v.stage, on: v.on }] }] }); if (who.ids.size) await api("PUT", "deal-people", crewBody(v.id, who.ids, who.fresh, company)); }, "Deal added").then(close, (e: Error) => { setError(e.message); setBusy(false); });
  };
  return <form onSubmit={(e) => { e.preventDefault(); save(); }}><h2>Add A Deal</h2><p className="dim">Describe the customer. This app has no place for company names.</p>
    <Field label="Customer description" hint={DESCRIBE}><input className="txt" required maxLength={100} value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
    <Field label="Product" hint="Put a comma between two."><input className="txt" maxLength={200} value={v.product} onChange={(e) => set({ product: e.target.value })} /></Field>
    <Field label="Net ACV"><Money required value={v.size} set={(size) => set({ size })} /></Field>
    <Field label="Type"><select className="txt" value={v.type} onChange={(e) => set({ type: e.target.value })}>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Term value={v.years} set={(years) => set({ years })} />
    {v.stage !== "lost" && <UpliftNote years={v.years} on={v.stage === "won" ? v.on : today()} won={v.stage === "won"} amount={amount(v.size)} />}
    <Field label="Start date" hint="Deal length runs from here to the close date."><input className="txt" type="date" required max={v.on} value={v.start || (shut ? "" : v.on)} onChange={(e) => set({ start: e.target.value })} /></Field>
    <div className="pair"><Field label="Where is it now?"><select className="txt" value={v.stage} onChange={(e) => set({ stage: e.target.value })}><Steps of={STAGES} /></select></Field><Field label="Date of that step"><input className="txt" type="date" required max={today()} value={v.on} onChange={(e) => set({ on: e.target.value })} /></Field></div>
    <CrewField company={company} ids={who.ids} fresh={who.fresh} set={(ids, fresh) => { setDirty(true); setWho({ ids, fresh }); }} />
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 18 }} disabled={busy}>{busy ? "Saving…" : "Add this deal"}</button></form>;
}

export function EditDeal({ d }: { d: Deal }) {
  const { run, open, close, setDirty } = useApp();
  const [v, setV] = useState({ name: d.name, product: d.product, size: commas(Math.round(d.annual ?? d.size)), type: d.type, years: d.years, learned: d.learned ?? "", start: startOf(d) ?? "", close: d.outcome === "open" ? null : last(d).on }), [error, setError] = useState("");
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); };
  // A win's typed amount is one year. The uplift is worked out from it, and a deal's own percentage is kept.
  const { s } = useApp(), [pick, setPick] = useState<Choice>(), was = { years: d.years, on: closedOn(d), uplift: d.uplift }, now = { years: v.years, on: v.close, tracked: true };
  const uplift = d.outcome === "won" ? settle(was, now, rateFor(s.uplifts, now.on, now.years), pick).uplift : null;
  return <form onSubmit={(e) => { e.preventDefault(); run(() => api("PUT", `deals/${d.id}`, { ...v, uplift, start: v.start || null, size: amount(v.size), updated_at: d.updated_at }), "Saved").then(() => open({ t: "deal", id: d.id }), (x: Error) => setError(x.message)); }}><h2>Edit Deal</h2>
    <Field label="Customer description" hint={DESCRIBE}><input className="txt" required maxLength={100} value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
    <Field label="Product" hint="Put a comma between two."><input className="txt" maxLength={200} value={v.product} onChange={(e) => set({ product: e.target.value })} /></Field>
    {d.outcome !== "lost" && <Field label="Net ACV"><Money required value={v.size} set={(size) => set({ size })} /></Field>}
    <Field label="Type"><select className="txt" value={v.type} onChange={(e) => set({ type: e.target.value as Deal["type"] })}>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Term value={v.years} set={(years) => set({ years })} />
    {d.outcome === "won" && <UpliftPick was={was} now={now} amount={amount(v.size)} picked={pick} set={(c) => { setDirty(true); setPick(c); }} />}
    <div className="pair"><Field label="Start date" hint="The day it began."><input className="txt" type="date" required={!!startOf(d)} max={d.steps.length > 1 || v.close === null ? d.steps[0].on : v.close} value={v.start} onChange={(e) => set({ start: e.target.value })} /></Field>{v.close !== null && <Field label="Close date" hint="The day it closed."><input className="txt" type="date" required min={d.steps.length > 1 ? d.steps.at(-2)!.on : v.start || undefined} max={today()} value={v.close} onChange={(e) => set({ close: e.target.value })} /></Field>}</div>
    <Field label="What this deal taught you" hint="Why it was won or lost."><textarea className="txt" rows={3} maxLength={1000} value={v.learned} onChange={(e) => set({ learned: e.target.value })} /></Field>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row" style={{ marginTop: 20 }}><button className="btn">Save</button><button type="button" className="btn q" onClick={() => { if (confirm(`Delete ${d.name}? Its steps go too. Any bullet you made from it stays.`)) run(() => api("DELETE", `deals/${d.id}`), "Deal deleted").then(close, (x: Error) => setError(x.message)); }}>Delete deal</button></div></form>;
}

export function DealView({ d }: { d: Deal }) {
  const { s, open, run } = useApp();
  const left = STAGES.filter(([k]) => k !== "first_meeting" && !d.steps.some((x) => x.stage === k));
  const [stage, setStage] = useState<Stage>(() => { const at = STAGES.findIndex(([k]) => k === last(d).stage); return (left.find(([k]) => STAGES.findIndex(([x]) => x === k) > at) ?? left[0])?.[0] ?? "won"; }), [on, setOn] = useState(today()), [error, setError] = useState("");
  const end = last(d).on, pick = left.some(([k]) => k === stage) ? stage : left[0]?.[0], stories = s.accomplishments.filter((a) => a.opportunity_id === d.id), entries = s.notes.filter((n) => !n.hidden_at && named(n.raw_text, d)), length = daysBetween(begin(d), d.outcome === "open" ? today() : end);
  const act = (f: () => Promise<unknown>, m: string) => { setError(""); run(f, m).catch((e: Error) => setError(e.message)); };
  return <><h2 className="acct">{d.name}</h2><div className="amt">{d.outcome === "lost" ? d.lost_reason ?? NO_REASON : full(d.size)}</div><p className="dim" style={{ marginTop: 6 }}>{d.product && `${d.product}. `}{typeName(d.type)}, {d.outcome}. {termSays(d.years)}{d.outcome === "won" && upliftSays(d)}{startOf(d) ? `${plural(length, "day")}${d.outcome === "open" ? " so far" : ""}, started ${short(begin(d))}. ` : ""}</p>{d.outcome === "won" && d.uplift === null && (d.years ?? 0) > 1 && <p style={{ marginTop: 10 }}>No uplift added yet. <button className="lk" onClick={() => open(rateFor(s.uplifts, end, d.years) === null ? { t: "target", year: Number(end.slice(0, 4)) } : { t: "edit-deal", id: d.id })}>{rateFor(s.uplifts, end, d.years) === null ? `Set the ${end.slice(0, 4)} rates` : "Add it"}</button></p>}{d.outcome === "lost" && <Field label="Why it was lost"><ReasonPick value={d.lost_reason} set={(reason) => act(() => api("PUT", `deals/${d.id}/lost-reason`, { reason }), "Reason saved")} /></Field>}
    {d.outcome === "open" ? <><h3>What Happened Next?</h3><div className="row" style={{ alignItems: "end" }}><select className="txt" aria-label="Step" style={{ flex: "1 1 190px", width: "auto" }} value={pick} onChange={(e) => setStage(e.target.value as Stage)}><Steps of={left} /></select><input className="txt" aria-label="Date" style={{ flex: "1 1 160px", width: "auto" }} type="date" min={end} max={today()} value={on} onChange={(e) => setOn(e.target.value)} /><button className="btn" onClick={() => act(() => api("POST", `deals/${d.id}/steps`, { stage: pick, on }), pick === "won" ? "Won. Your dashboard is updated" : "Step saved")}>Save step</button></div></> : d.learned ? <p style={{ marginTop: 18, fontSize: 20 }}>{d.learned}</p> : <p style={{ marginTop: 18 }}>Why did it go this way? <button className="lk" onClick={() => open({ t: "edit-deal", id: d.id })}>Write it down</button></p>}
    {error && <p className="error" role="alert">{error}</p>}
    <Crew deal={d.id} name={d.name} />
    <h3>The Path</h3>{GROUPS.map((g, i) => { const l = d.steps.filter((x) => groupOf(x.stage) === i); return l.length > 0 && <div key={g} className="grp"><h4>{g}</h4>{l.map((x) => { const j = d.steps.indexOf(x); return <div key={x.stage + x.on} className="li"><b>{stageName(x.stage)}</b><span style={{ textAlign: "right" }}>{short(x.on)}{j > 0 && <small>{plural(daysBetween(d.steps[j - 1].on, x.on), "day")} later</small>}</span></div>; })}</div>; })}
    {d.steps.length > 1 && <button className="lk" style={{ marginTop: 8, minHeight: 32 }} onClick={() => act(() => api("DELETE", `deals/${d.id}/steps/last`), "Last step undone")}>Undo last step</button>}
    <h3>{stories.length ? "In Your Career" : "Worth A Bullet?"}</h3>{stories.map((a) => <p key={a.id}><button className="lk" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a)}</button></p>)}{!stories.length && <button className="lk" onClick={() => open({ t: "edit-accomplishment", from: { opportunity_id: d.id, happened_on: d.outcome === "open" ? null : end, role_id: roleOn(s.roles, end) } })}>Add it as a career bullet</button>}
    {entries.length > 0 && <><h3>From Your Journal</h3>{entries.map((n) => <div key={n.id} className="ent"><time>{short(n.entry_date)}</time><div><button className="lk" onClick={() => open({ t: "note", id: n.id })}>{headline(n)}</button><p className="pre">{n.raw_text}</p></div></div>)}</>}
    <OnTheList name={d.name} />
    <button className="btn q" style={{ marginTop: 28 }} onClick={() => open({ t: "edit-deal", id: d.id })}>Edit deal</button></>;
}

type Picked = Row & { id: string; nick: string; keep: boolean };
export function BringFile() {
  const { s, run, close, setDirty } = useApp();
  const [text, setText] = useState(""), [rows, setRows] = useState<Picked[]>(), [dropped, setDropped] = useState<string[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  if (!s.roles.length) return <NeedRole />;
  const read = (t: string) => {
    const r = readRows(t, today());
    if (!r) return setError("I need a first row with headings for the customer, the amount and a date.");
    setError(""); setDirty(true); setDropped(r.dropped); setText(""); setRows(r.rows.map((x) => ({ ...x, id: crypto.randomUUID(), nick: "", keep: !x.problem })));
  };
  if (!rows) return <><h2>Bring A File</h2><p style={{ marginTop: 10 }}>Only use a file you're allowed to have. It's read on this device and never uploaded, and you approve each row before it's saved.</p>
    <Field label="Choose a CSV file" hint="From a spreadsheet, use Save As or Download, then CSV."><input className="txt" style={{ padding: 11 }} type="file" accept=".csv,.tsv,.txt,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 2e6) return setError("That file is too big. Try one under 2 MB."); f.text().then(read, () => setError("I couldn't read that file.")); }} /></Field>
    <Field label="Or paste rows, with the headings"><textarea className="txt" rows={6} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></Field>{error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 16 }} disabled={!text.trim()} onClick={() => read(text)}>Check the rows</button></>;
  const ok = rows.filter((r) => !r.problem), keep = ok.filter((r) => r.keep), set = (id: string, p: Partial<Picked>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const save = () => {
    if (keep.some((r) => !r.nick.trim())) return setError("Describe the customer on every row you keep.");
    if (keep.some((r) => looksNamed(r.nick))) return setError(NAMED);
    setBusy(true); setError("");
    run(() => api("POST", "deals", { deals: keep.map((r) => ({ id: r.id, role_id: roleOn(s.roles, r.on!), name: r.nick, product: r.product, size: r.size, type: "new_logo", start: r.start, steps: [{ stage: r.stage, on: r.on }] })) }), `${plural(keep.length, "deal")} saved`).then(close, (e: Error) => { setError(e.message); setBusy(false); });
  };
  return <><h2>{ok.length} of {rows.length} rows are ready</h2><p style={{ marginTop: 10 }}>Describe each customer. The names in your file stay on this screen and are never saved.</p>{dropped.length > 0 && <p style={{ marginTop: 10 }}><b>Left out completely:</b> {dropped.join(", ")}</p>}
    {rows.map((r) => <div key={r.id} style={{ borderTop: "1px solid var(--line)", padding: "16px 0", marginTop: 14 }}><div className="row"><b>{r.was}</b><span className="dim sp">{r.raw}{r.size > 0 && ` becomes ${full(r.size)}`}</span></div>{r.problem ? <p style={{ marginTop: 6 }}><b>Skipped.</b> {r.problem}.</p> : <><div className="row" style={{ marginTop: 10 }}><input className="txt" style={{ flex: "2 1 180px", width: "auto" }} aria-label={`Customer description for ${r.was}`} placeholder="Such as “Regional bank”" maxLength={100} value={r.nick} onChange={(e) => set(r.id, { nick: e.target.value })} /><select className="txt" style={{ flex: "1 1 150px", width: "auto" }} aria-label={`Stage for ${r.was}`} value={r.stage} onChange={(e) => set(r.id, { stage: e.target.value as Stage })}>{STAGES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div><label className="check"><input type="checkbox" checked={r.keep} onChange={(e) => set(r.id, { keep: e.target.checked })} />Keep this one, {short(r.on!)}</label></>}</div>)}
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 18 }} disabled={busy || !keep.length} onClick={save}>{busy ? "Saving…" : "Save the rows I kept"}</button></>;
}

export function TargetForm({ at }: { at?: number }) {
  const { s, run, close } = useApp();
  const targetIn = (y: number) => { const t = s.targets.find((x) => x.year === y)?.target; return t ? commas(Number(t)) : ""; };
  const now = at ?? Number(today().slice(0, 4)), [year, setYear] = useState(now), [v, setV] = useState(targetIn(now)), [error, setError] = useState("");
  return <><form onSubmit={(e) => { e.preventDefault(); run(() => api("PUT", "target", { year, target: amount(v) }), "Quota saved").then(close, (x: Error) => setError(x.message)); }}><h2>Your Quota</h2>
    <Field label="Year"><input className="txt" type="number" required min={1990} max={2100} value={year} onChange={(e) => { const y = Number(e.target.value); setYear(y); if (targetIn(y) || v === targetIn(year)) setV(targetIn(y)); }} /></Field>
    <Field label="Quota"><Money required value={v} set={setV} /></Field>
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 20 }}>Save</button></form>{year >= 1990 && year <= 2100 && <UpliftRates key={year} year={year} />}</>;
}
