import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Actions, Field } from "../career/Forms.tsx";
import { api } from "../data.ts";
import { PROJECTS, worded } from "./projects.ts";
import type { Words } from "./words.ts";

const pad = <T,>(l: T[], n: number, blank: T) => Array.from({ length: n }, (_, i) => l[i] ?? blank);
/** Everything on the portfolio that the owner writes. Totals come from their deals. */
export function WordsForm() {
  const { s, run, close, setDirty } = useApp(), w = s.profile?.portfolio;
  const [v, setV] = useState({ role: w?.role ?? "", hook: w?.hook ?? "", about: w?.about ?? "", before: w?.before ?? "", note: w?.note ?? "", year: w?.quota?.year ?? "", percent: w?.quota ? String(w.quota.percent) : "", claims: pad(w?.claims ?? [], 2, { big: "", label: "" }), extra: w?.extra ?? { big: "", head: "", text: "" }, values: pad(w?.values ?? [], 5, { name: "", text: "" }), projects: PROJECTS.map((p) => worded(p, w?.projects)) });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); };
  const at = <T,>(l: T[], i: number, p: Partial<T>) => l.map((x, k) => (k === i ? { ...x, ...p } : x));
  const save = () => {
    const { year, percent, claims, extra, values, ...rest } = v, some = (o: object) => Object.values(o).some((x) => String(x).trim());
    if (Boolean(year.trim()) !== Boolean(percent.trim())) return setError("Add both the quota year and the percent, or leave both blank.");
    setBusy(true); setError("");
    const body: Words = { ...rest, quota: year.trim() ? { year: year.trim(), percent: Number(percent.replace("%", "")) } : null, claims: claims.filter(some), extra: some(extra) ? extra : null, values: values.filter(some) };
    run(() => api("PUT", "portfolio-words", body), "Saved").then(close, (x: Error) => { setError(x.message); setBusy(false); });
  };
  return <form onSubmit={(e) => { e.preventDefault(); save(); }}>
    <h2>Portfolio Words</h2><p className="dim">Totals and deal sizes come from your deals, so they stay up to date.</p>
    <Field label="Your role"><input className="txt" maxLength={120} value={v.role} onChange={(e) => set({ role: e.target.value })} /></Field>
    <Field label="Opening line" hint="A pitch for one reader replaces it."><textarea className="txt" rows={2} maxLength={160} value={v.hook} onChange={(e) => set({ hook: e.target.value })} /></Field>
    <Field label="Who you are"><textarea className="txt" rows={6} maxLength={700} value={v.about} onChange={(e) => set({ about: e.target.value })} /></Field>
    <h3>Your Results</h3>
    <div className="pair"><Field label="Quota year"><input className="txt" inputMode="numeric" maxLength={4} value={v.year} onChange={(e) => set({ year: e.target.value })} /></Field><Field label="Percent of quota"><input className="txt" inputMode="numeric" maxLength={5} value={v.percent} onChange={(e) => set({ percent: e.target.value })} /></Field></div>
    {v.claims.map((c, i) => <div key={i} className="pair"><Field label={`Result ${i + 1}`}><input className="txt" maxLength={12} value={c.big} onChange={(e) => set({ claims: at(v.claims, i, { big: e.target.value }) })} /></Field><Field label={`What result ${i + 1} means`}><input className="txt" maxLength={90} value={c.label} onChange={(e) => set({ claims: at(v.claims, i, { label: e.target.value }) })} /></Field></div>)}
    <Field label="Words about the year before your quota year" hint="Such as “my first year in sales”. They end the sentence under The Results."><input className="txt" maxLength={80} value={v.before} onChange={(e) => set({ before: e.target.value })} /></Field>
    <Field label="Footnote" hint="An asterisk points to it from the year after your quota year."><textarea className="txt" rows={3} maxLength={240} value={v.note} onChange={(e) => set({ note: e.target.value })} /></Field>
    <h3>Core Values</h3>
    {v.values.map((x, i) => <div key={i}><Field label={`Value ${i + 1}`}><input className="txt" maxLength={60} value={x.name} onChange={(e) => set({ values: at(v.values, i, { name: e.target.value }) })} /></Field><Field label={`What value ${i + 1} means to you`}><textarea className="txt" rows={4} maxLength={500} value={x.text} onChange={(e) => set({ values: at(v.values, i, { text: e.target.value }) })} /></Field></div>)}
    <h3>What You Build On Your Own Time</h3>
    {v.projects.map((x, i) => <div key={x.key}><Field label={`Project ${i + 1}`}><input className="txt" maxLength={40} value={x.title} onChange={(e) => set({ projects: at(v.projects, i, { title: e.target.value }) })} /></Field><Field label={`What project ${i + 1} is`}><textarea className="txt" rows={3} maxLength={200} value={x.line} onChange={(e) => set({ projects: at(v.projects, i, { line: e.target.value }) })} /></Field><Field label={`Who does what on project ${i + 1}`}><textarea className="txt" rows={2} maxLength={160} value={x.who} onChange={(e) => set({ projects: at(v.projects, i, { who: e.target.value }) })} /></Field></div>)}
    <Actions busy={busy} error={error} />
  </form>;
}
