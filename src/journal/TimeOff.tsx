import { useEffect, useState } from "react";
import { useApp } from "../app-context.ts";
import { addDays, api, isWeekend, long, monthName, plural, short, sunday, today, weekday, type Note, type TimeOff } from "../data.ts";

type Kind = TimeOff["kind"];
export const KINDS: [Kind, string][] = [["vacation", "Vacation"], ["holiday", "Holiday"], ["day_off", "Day off"], ["other", "Other"]];
export const offName = (t: TimeOff) => t.label || KINDS.find(([k]) => k === t.kind)![1];
/** A holiday inside a vacation keeps its own name. */
export const offOn = (list: TimeOff[], d: string) => { const on = list.filter((t) => t.start_date <= d && d <= t.end_date); return on.find((t) => t.kind === "holiday") ?? on[0]; };
export const offSpan = (t: { start_date: string; end_date: string }) => (t.start_date === t.end_date ? `${weekday(t.start_date)}, ${short(t.start_date)}` : `${short(t.start_date)} to ${short(t.end_date)}`);
const daysIn = (a: string, b: string) => { const l: string[] = []; for (let d = a; d <= b; d = addDays(d, 1)) l.push(d); return l; };

export type Pick = { start_date: string; end_date: string; id?: string };
/** A month to pick days or a whole week from, then a reason. Works for past and future days. */
export function TimeOffPicker({ all, pick, setPick }: { all: Note[]; pick?: Pick; setPick: (p?: Pick) => void }) {
  const { s, run } = useApp(), now = today();
  const [m, setM] = useState(now.slice(0, 7)), [whole, setWhole] = useState(false), [kind, setKind] = useState<Kind>(), [label, setLabel] = useState(""), [error, setError] = useState("");
  useEffect(() => { const t = s.time_off.find((x) => x.id === pick?.id); setKind(t?.kind); setLabel(t?.label ?? ""); setError(""); if (pick && !(pick.start_date.slice(0, 7) <= m && m <= pick.end_date.slice(0, 7))) setM(pick.start_date.slice(0, 7)); }, [pick?.start_date, pick?.id]);
  const first = `${m}-01`, oldest = all.at(-1)?.entry_date ?? now, cells: string[] = [];
  for (let w = sunday(first); w.slice(0, 7) <= m; w = addDays(w, 7)) cells.push(...daysIn(w, addDays(w, 6)));
  const tap = (d: string) => {
    const t = offOn(s.time_off, d), stretching = pick && !pick.id && pick.start_date === pick.end_date && d !== pick.start_date;
    if (t && !(t.kind === "holiday" && (whole || stretching))) return setPick(pick?.id === t.id ? undefined : { ...t }); // a holiday can sit inside a longer stretch
    if (whole) return setPick({ start_date: addDays(sunday(d), 1), end_date: addDays(sunday(d), 5) });
    if (pick && stretching) return setPick(d > pick.start_date ? { start_date: pick.start_date, end_date: d } : { start_date: d, end_date: pick.start_date });
    setPick(pick && !pick.id && pick.start_date === d && pick.end_date === d ? undefined : { start_date: d, end_date: d });
  };
  const work = pick ? daysIn(pick.start_date, pick.end_date).filter((d) => !isWeekend(d)).length : 0, wrote = pick ? [...new Set(all.filter((n) => n.entry_date >= pick.start_date && n.entry_date <= pick.end_date).map((n) => n.entry_date))] : [];
  const done = () => setPick(), failed = (e: Error) => setError(e.message);
  const save = () => {
    if (!pick || !kind) return setError("Pick a reason first.");
    const was = s.time_off.find((t) => t.id === pick.id), t = { id: pick.id ?? crypto.randomUUID(), start_date: pick.start_date, end_date: pick.end_date, kind, label: label.trim() || null };
    if (was) run(() => api("PUT", `time-off/${t.id}`, { ...t, updated_at: was.updated_at }), "Time off saved").then(done, failed);
    else run(() => api("POST", "time-off", t), "Time off saved", () => api("DELETE", `time-off/${t.id}`)).then(done, failed);
  };
  const remove = () => { const { updated_at: _, ...t } = s.time_off.find((x) => x.id === pick?.id)!; run(() => api("DELETE", `time-off/${t.id}`), "Time off removed", () => api("POST", "time-off", t)).then(done, failed); };
  const step = (n: number) => setM(addDays(first, n > 0 ? 32 : -1).slice(0, 7));
  const next = s.time_off.filter((t) => t.end_date >= now).sort((a, b) => a.start_date.localeCompare(b.start_date)).slice(0, 3);
  return <div id="timeoff"><h3>Time Off</h3><p className="dim">Days you didn't work, so they don't look like days you missed.</p>
    <div className="seg" style={{ margin: "14px 0" }} role="group" aria-label="What to pick"><button aria-pressed={!whole} onClick={() => { setWhole(false); setPick(); }}>Pick days</button><button aria-pressed={whole} onClick={() => { setWhole(true); setPick(); }}>Whole week</button></div>
    <div className="mc"><div className="mt0"><button aria-label="Earlier month" onClick={() => step(-1)}>‹</button><b aria-live="polite">{monthName(first)}</b><button aria-label="Later month" onClick={() => step(1)}>›</button></div>
      <div className="mg">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="h" aria-hidden="true">{d}</span>)}
        {cells.map((d) => { const t = offOn(s.time_off, d), wrote = all.some((n) => n.entry_date === d), blank = !t && !wrote && d < now && d > oldest && !isWeekend(d), on = pick && d >= pick.start_date && d <= pick.end_date;
          return <button key={d} onClick={() => tap(d)} aria-pressed={!!on} aria-label={`${long(d)}${t ? `, ${offName(t)}` : wrote ? ", entry written" : blank ? ", blank" : ""}`} data-tip={t ? offName(t) : undefined} className={[d.slice(0, 7) !== m && "out", t && "off", wrote && "wrote", blank && "blank", d === now && "now", on && "on", isWeekend(d) && "we"].filter(Boolean).join(" ")}>{Number(d.slice(8))}<i /></button>; })}</div>
      <div className="mk"><span><i className="w" />Entry</span><span><i className="b" />Blank</span><span><i className="o" />Time off</span></div></div>
    {pick ? <div className="tf"><b className="tt">{offSpan(pick)}</b><p className="dim">{work ? plural(work, "workday") : "Weekend"}{!whole && !pick.id && pick.start_date === pick.end_date ? ". Pick another day to make it a longer stretch." : ""}</p>
        <p style={{ fontWeight: 600, margin: "14px 0 8px" }}>Why no entry?</p><div className="row" role="group" aria-label="Reason">{KINDS.map(([k, t]) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => { setKind(k); setError(""); }}>{t}</button>)}</div>
        <label style={{ display: "block", marginTop: 16 }}><span style={{ fontWeight: 600, display: "block", marginBottom: 6 }}>Name it, if you like</span><input className="txt" maxLength={60} value={label} placeholder={kind === "holiday" ? "Thanksgiving" : kind === "vacation" ? "Beach week" : "Optional"} onChange={(e) => setLabel(e.target.value)} /></label>
        {wrote.length > 0 && <p className="dim" style={{ marginTop: 12 }}>You wrote on {wrote.map(short).join(", ")}. {wrote.length === 1 ? "That entry stays" : "Those entries stay"}.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row" style={{ marginTop: 16 }}><button className="btn" onClick={save}>{pick.id ? "Save changes" : "Mark as time off"}</button><button className="btn q" onClick={() => (pick.id ? remove() : setPick())}>{pick.id ? "Remove" : "Cancel"}</button></div></div>
      : next.length > 0 && <div style={{ marginTop: 18 }}><p style={{ fontWeight: 600, marginBottom: 8 }}>Coming up</p>{next.map((t) => <button key={t.id} className="li" onClick={() => setPick({ ...t })}><b>{offName(t)}</b><small>{offSpan(t)}</small></button>)}</div>}</div>;
}
