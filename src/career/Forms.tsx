import { useId, useState, type ReactNode } from "react";
import { useApp } from "../app-context.ts";
import { api, skillsOf, today, type Accomplishment, type Audience, type Praise, type Role, type YearResult } from "../data.ts";
import { autoText, partOf } from "./flags.ts";
import { reads, splitYears } from "./years.ts";

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;

/** Shared save logic: one id per form, so a double tap can't create two records. */
function useForm<T extends { id: string }>(path: string, saved: T | undefined, start: Omit<T, "id" | "updated_at">, done: (id: string) => void) {
  const { run, setDirty } = useApp();
  const [v, setV] = useState(() => ({ ...start, ...saved, id: saved?.id ?? crypto.randomUUID() }) as unknown as T);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<T>) => { setDirty(true); setV((x) => ({ ...x, ...patch })); };
  const save = async (extra: Partial<T> = {}) => {
    setBusy(true); setError("");
    try {
      await run(() => (saved ? api("PUT", `${path}/${v.id}`, { ...v, ...extra }) : api("POST", path, { ...v, ...extra })), "Saved");
      done(v.id);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return { v, set, save, error, setError, busy };
}

export const Actions = ({ busy, error, onDelete }: { busy: boolean; error: string; onDelete?: () => void }) => <>
  {error && <p className="error" role="alert">{error}</p>}
  <div className="row" style={{ marginTop: 22 }}><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save"}</button>{onDelete && <button type="button" className="btn q" onClick={onDelete}>Delete</button>}</div>
</>;

export function RoleForm({ role }: { role?: Role }) {
  const { s, open, run, close, setRoleId } = useApp();
  const f = useForm<Role>("roles", role, { company: "", title: "", start_date: "", end_date: null, summary: "", scope: "", grew: "" }, (id) => { setRoleId(id); open({ t: "role", id }); });
  const used = s.accomplishments.some((a) => a.role_id === role?.id);
  const remove = () => {
    if (used) return f.setError("Move or delete this role's bullets first.");
    const { updated_at: _, ...again } = role!;
    run(() => api("DELETE", `roles/${role!.id}`), "Role deleted", () => api("POST", "roles", again)).then(close, (e: Error) => f.setError(e.message));
  };
  return <form onSubmit={(e) => { e.preventDefault(); f.save(); }}>
    <h2>{role ? "Edit Role" : "Add A Role"}</h2>
    <Field label="Job title"><input className="txt" required maxLength={200} value={f.v.title} onChange={(e) => f.set({ title: e.target.value })} /></Field>
    <Field label="Company"><input className="txt" required maxLength={200} value={f.v.company} onChange={(e) => f.set({ company: e.target.value })} /></Field>
    <div className="pair">
      <Field label="Started"><input className="txt" type="date" required value={f.v.start_date} onChange={(e) => f.set({ start_date: e.target.value })} /></Field>
      <Field label="Ended" hint="Leave empty if current"><input className="txt" type="date" min={f.v.start_date} value={f.v.end_date ?? ""} onChange={(e) => f.set({ end_date: e.target.value || null })} /></Field>
    </div>
    <Field label="Summary" hint="What you were hired to do, and what you ended up doing."><textarea className="txt" rows={4} maxLength={4000} value={f.v.summary ?? ""} onChange={(e) => f.set({ summary: e.target.value })} /></Field>
    <Field label="Scope" hint="Team size, who you served, territory or program size."><textarea className="txt" rows={2} maxLength={2000} value={f.v.scope ?? ""} onChange={(e) => f.set({ scope: e.target.value })} /></Field>
    <Field label="How you grew" hint="One sentence on what this job changed about you."><textarea className="txt" rows={2} maxLength={1000} value={f.v.grew ?? ""} onChange={(e) => f.set({ grew: e.target.value })} /></Field>
    <Actions busy={f.busy} error={f.error} onDelete={role && remove} />
  </form>;
}

export function AccomplishmentForm({ item, from }: { item?: Accomplishment; from?: Partial<Accomplishment> }) {
  const { s, open } = useApp();
  const listId = useId();
  const f = useForm<Accomplishment>("accomplishments", item, {
    role_id: s.roles[0]?.id ?? "", journal_entry_id: null, title: "", happened_on: null, date_is_approximate: false,
    situation: "", action: "", result: "", metric: "", skills: [], private_text: "", opportunity_id: null, in_portfolio: false, in_resume: true, starred: false, position: Math.max(0, ...s.accomplishments.map((a) => a.position)) + 1, short: "", by_year: [], flag_text: null, ...from,
  }, (id) => open({ t: "accomplishment", id }));
  const [typed, setTyped] = useState("");
  const add = (raw: string) => {
    const known = new Map(skillsOf(s.accomplishments).map(([k]) => [k.toLowerCase(), k]));
    const next = raw.split(",").map((x) => x.trim()).filter(Boolean).map((x) => known.get(x.toLowerCase()) ?? x);
    const skills = [...new Set([...f.v.skills, ...next])];
    f.set({ skills }); setTyped("");
    return skills;
  };
  const suggest = skillsOf(s.accomplishments).map(([k]) => k).filter((k) => !f.v.skills.includes(k));
  if (!s.roles.length) return <><h2>Add A Role First</h2><p>Every bullet belongs to a role.</p><button className="btn mt" onClick={() => open({ t: "edit-role" })}>Add a role</button></>;
  const area = (k: "situation" | "action" | "result" | "private_text", label: string, hint: string) =>
    <Field label={label} hint={hint}><textarea className="txt" rows={3} maxLength={8000} value={f.v[k] ?? ""} onChange={(e) => f.set({ [k]: e.target.value })} /></Field>;
  const years = f.v.by_year, year = (i: number, p: Partial<YearResult>) => f.set({ by_year: years.map((y, k) => (k === i ? { ...y, ...p } : y)) }), found = !years.length ? splitYears(f.v.title) : null;
  const prepared = !!(f.v.metric || f.v.happened_on || f.v.situation || f.v.action || f.v.result || f.v.skills.length || f.v.private_text || f.v.opportunity_id);
  return <form onSubmit={(e) => { e.preventDefault(); f.save({ skills: typed.trim() ? add(typed) : f.v.skills, by_year: years.filter((y) => y.year.trim() || y.value.trim()) }); }}>
    <h2>{item ? "Edit Bullet" : "Add A Bullet"}</h2>
    <Field label="Your bullet" hint="In your own words. Describe customers generally, such as “a large US bank.”"><textarea className="txt" rows={4} required maxLength={1000} value={f.v.title} onChange={(e) => f.set({ title: e.target.value.replace(/\n/g, " ") })} /></Field>
    <Field label="Role"><select className="txt" required value={f.v.role_id} onChange={(e) => f.set({ role_id: e.target.value })}>{s.roles.map((r) => <option key={r.id} value={r.id}>{r.title}, {r.company}</option>)}</select></Field>
    <label className="check"><input type="checkbox" checked={f.v.starred} onChange={(e) => f.set({ starred: e.target.checked })} />Star it as a career highlight</label>
    <h3>Results By Year</h3>{!years.length && <p className="dim">For a bullet that covers more than one year, such as quota.</p>}
    {found && <button type="button" className="btn q" style={{ margin: "10px 0" }} onClick={() => f.set(found)}>Split this into {found.by_year.map((y) => y.year).join(", ")}</button>}
    {years.map((y, i) => <div key={i} className="row" style={{ marginTop: 10 }}><input className="txt" style={{ flex: "0 0 84px" }} aria-label="Year" inputMode="numeric" pattern="(19|20)[0-9]{2}" title="A four-digit year" required maxLength={4} placeholder="2025" value={y.year} onChange={(e) => year(i, { year: e.target.value })} /><input className="txt" style={{ flex: "1 1 100px", width: "auto" }} aria-label={`Result for ${y.year || "this year"}`} required maxLength={60} placeholder="$2M" value={y.value} onChange={(e) => year(i, { value: e.target.value })} /><input className="txt" style={{ flex: "2 1 150px", width: "auto" }} aria-label={`Note for ${y.year || "this year"}`} maxLength={120} placeholder="120% of quota" value={y.note} onChange={(e) => year(i, { note: e.target.value })} /><button type="button" className="lk" aria-label={`Remove ${y.year || "this year"}`} onClick={() => f.set({ by_year: years.filter((_, k) => k !== i) })}>Remove</button></div>)}
    <button type="button" className="lk" style={{ marginTop: 12, minHeight: 36 }} onClick={() => f.set({ by_year: [...years, { year: "", value: "", note: "" }] })}>Add a year</button>
    {years.length > 0 && <Field label="Short version for Career" hint="Shown above the years. Your resume still uses the full bullet."><input className="txt" maxLength={300} value={f.v.short ?? ""} onChange={(e) => f.set({ short: e.target.value })} /></Field>}
    <details style={{ marginTop: 26 }} open={prepared}><summary>Prepare it for an interview (optional)</summary>
      {area("situation", "The problem", "What was wrong or needed?")}
      {area("action", "What you did", "Your part, not the team's.")}
      {area("result", "What changed", "The result, and who it helped.")}
      <Field label="The number to lead with" hint="Shown large on your portfolio. Keep it short: 85 days, $2M, 45 → 12 minutes."><input className="txt" maxLength={300} value={f.v.metric ?? ""} onChange={(e) => f.set({ metric: e.target.value })} /></Field>
      <Field label="Date" hint="Puts its marker in the right spot on the timeline."><input className="txt" type="date" value={f.v.happened_on ?? ""} onChange={(e) => f.set({ happened_on: e.target.value || null })} /></Field>
      <label className="check"><input type="checkbox" checked={f.v.date_is_approximate} onChange={(e) => f.set({ date_is_approximate: e.target.checked })} />This date is a guess</label>
      <Field label="Strengths it shows" hint="Such as Coaching or Technical depth. Press Enter or a comma after each one.">
        <input className="txt" list={listId} value={typed} maxLength={60} onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : (f.set({}), setTyped(e.target.value)))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (typed.trim()) add(typed); } }} />
        <datalist id={listId}>{suggest.map((k) => <option key={k} value={k} />)}</datalist>
      </Field>
      {f.v.skills.length > 0 && <div className="row" style={{ marginTop: 8 }}>{f.v.skills.map((k) => <button type="button" key={k} className="chip" aria-label={`Remove ${k}`} onClick={() => f.set({ skills: f.v.skills.filter((x) => x !== k) })}>{k} ×</button>)}</div>}
      {s.deals.length + s.past.length + s.lost.length > 0 && <Field label="Deal it came from"><select className="txt" value={f.v.opportunity_id ?? ""} onChange={(e) => f.set({ opportunity_id: e.target.value || null })}><option value="">None</option>{[...s.deals, ...s.past, ...s.lost].map((d) => <option key={d.id} value={d.id}>{d.product ? `${d.name}, ${d.product}` : d.name}</option>)}</select></Field>}
      {area("private_text", "Private details", "Anything you'd never put on a portfolio.")}
    </details>
    <Actions busy={f.busy} error={f.error} />
  </form>;
}

/** The owner's own words, date and visibility for a highlight's markers. Anything left empty stays automatic. */
export function FlagForm({ item }: { item: Accomplishment }) {
  const { s, open } = useApp();
  const f = useForm<Accomplishment>("accomplishments", item, item, (id) => open({ t: "accomplishment", id }));
  const role = s.roles.find((r) => r.id === item.role_id)!, years = f.v.by_year;
  const flag = (i: number, p: YearResult["flag"]) => f.set({ by_year: years.map((y, k) => (k === i ? { ...y, flag: { ...y.flag, ...p } } : y)) });
  const words = (value: string, auto: string, set: (v: string) => void) => <Field label="What it says"><textarea className="txt" rows={3} maxLength={300} placeholder={auto} value={value} onChange={(e) => set(e.target.value)} /></Field>;
  const clean = ({ flag: g, ...y }: YearResult): YearResult => { const p = partOf(y.year, role, today()), on = g?.on && g.on >= p.from && g.on <= p.to ? g.on : undefined, text = g?.text?.trim() || undefined; return text || on || g?.hide ? { ...y, flag: { text, on, hide: g?.hide || undefined } } : y; };
  return <form onSubmit={(e) => { e.preventDefault(); f.save({ by_year: years.map(clean) }); }}>
    <h2>{years.length > 1 ? "Edit Markers" : "Edit Marker"}</h2>
    <p className="dim" style={{ marginTop: 8 }}>This changes the timeline only. Your bullet stays as you wrote it. Leave the words empty to use the bullet's.</p>
    {years.map((y, i) => { const p = partOf(y.year, role, today()), shown = !y.flag?.hide; return <div key={i} role="group" aria-label={`${y.value} in ${y.year}`}><h3>{y.value} in {y.year}</h3>
      <label className="check"><input type="checkbox" checked={shown} onChange={(e) => flag(i, { hide: !e.target.checked })} />Show this marker</label>
      {shown && <>{words(y.flag?.text ?? "", autoText(f.v, y), (text) => flag(i, { text }))}
        {!p.empty && <Field label="Date" hint={`Any day in ${y.year} while you had this role. Leave it empty for the middle.`}><input className="txt" type="date" min={p.from} max={p.to} value={y.flag?.on ?? ""} onChange={(e) => flag(i, { on: e.target.value || undefined })} /></Field>}</>}</div>; })}
    {!years.length && <>{words(f.v.flag_text ?? "", autoText(f.v), (flag_text) => f.set({ flag_text }))}
      <Field label="Date" hint="Moves the marker along the timeline. A date outside this role puts it at the role's edge."><input className="txt" type="date" value={f.v.happened_on ?? ""} onChange={(e) => f.set({ happened_on: e.target.value || null, date_is_approximate: false })} /></Field>
      <p className="dim" style={{ marginTop: 18 }}>To remove the marker, take the star off the bullet.</p></>}
    <Actions busy={f.busy} error={f.error} />
  </form>;
}

export function PraiseForm({ praise, from }: { praise?: Praise; from?: Partial<Praise> }) {
  const { s, run, close, open } = useApp();
  const f = useForm<Praise>("praise", praise, { quote: "", from_name: "", from_role: "", permission: "not_asked", accomplishment_id: null, ...from }, (id) => open({ t: "praise", id }));
  const remove = () => { const { updated_at: _, ...again } = praise!; run(() => api("DELETE", `praise/${praise!.id}`), "Praise deleted", () => api("POST", "praise", again)).then(close, (e: Error) => f.setError(e.message)); };
  // Agreement covers the words they saw, so changing the words means asking again.
  const reset = praise && f.v.quote !== praise.quote && praise.permission !== "not_asked";
  return <form onSubmit={(e) => { e.preventDefault(); f.save(reset ? { permission: "not_asked" } : {}); }}>
    <h2>{praise ? "Edit Praise" : "Save Praise"}</h2>
    <Field label="What did they say?" hint="Use their words."><textarea className="txt" required rows={4} maxLength={2000} value={f.v.quote} onChange={(e) => f.set({ quote: e.target.value })} /></Field>
    {reset && <p style={{ marginTop: 8, fontWeight: 600 }}>You changed the words, so this goes back to “haven't asked.”</p>}
    <Field label="Who said it?" hint="Only you see this."><input className="txt" required maxLength={200} value={f.v.from_name} onChange={(e) => f.set({ from_name: e.target.value })} /></Field>
    <Field label="How would you describe them to a stranger?"><input className="txt" maxLength={200} placeholder="Finance director, hotel group" value={f.v.from_role ?? ""} onChange={(e) => f.set({ from_role: e.target.value })} /></Field>
    <Field label="Which bullet is it about?"><select className="txt" value={f.v.accomplishment_id ?? ""} onChange={(e) => f.set({ accomplishment_id: e.target.value || null })}><option value="">None yet</option>{s.accomplishments.map((a) => <option key={a.id} value={a.id}>{reads(a).slice(0, 90)}</option>)}</select></Field>
    <Actions busy={f.busy} error={f.error} onDelete={praise && remove} />
  </form>;
}

export function ProfileForm() {
  const { s, run, close, setDirty } = useApp();
  const [v, setV] = useState({ name: s.profile?.name ?? "", tagline: s.profile?.tagline ?? "", next_role: s.profile?.next_role ?? "", location: s.profile?.location ?? "", email: s.profile?.email ?? "", linkedin: s.profile?.linkedin ?? "", education: s.profile?.education ?? "" });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setDirty(true); setV({ ...v, [k]: e.target.value }); };
  return <form onSubmit={(e) => { e.preventDefault(); setBusy(true); run(() => api("PUT", "profile", v), "Saved").then(close, (x: Error) => { setError(x.message); setBusy(false); }); }}>
    <h2>About You</h2>
    <Field label="Your name"><input className="txt" maxLength={100} value={v.name} onChange={set("name")} /></Field>
    <Field label="Your career in one line" hint="Where you started, and where you are now."><textarea className="txt" rows={2} maxLength={200} value={v.tagline} onChange={set("tagline")} /></Field>
    <Field label="What's next?" hint="The role you're working toward."><input className="txt" maxLength={100} value={v.next_role} onChange={set("next_role")} /></Field>
    <h3>For Your Portfolio And Resume</h3><p className="dim">Only shown on pages you choose to share.</p>
    <Field label="City and state"><input className="txt" maxLength={100} value={v.location} onChange={set("location")} /></Field>
    <Field label="Email"><input className="txt" type="email" maxLength={200} value={v.email} onChange={set("email")} /></Field>
    <Field label="LinkedIn address"><input className="txt" maxLength={300} placeholder="linkedin.com/in/you" value={v.linkedin} onChange={set("linkedin")} /></Field>
    <Field label="Education" hint="One line for each degree."><textarea className="txt" rows={2} maxLength={500} value={v.education} onChange={set("education")} /></Field>
    <Actions busy={busy} error={error} />
  </form>;
}

export function AudienceForm({ a }: { a: Audience }) {
  const { s, close } = useApp();
  const f = useForm<Audience>("audiences", a, { name: "", pitch: "", strengths: [] }, close), known = [...new Set([...f.v.strengths, ...skillsOf(s.accomplishments).map(([k]) => k)])];
  return <form onSubmit={(e) => { e.preventDefault(); f.save(); }}><h2>{a.name}</h2><p className="dim">Used by both your portfolio and your resume.</p>
    <Field label="Who they are"><input className="txt" required maxLength={200} value={f.v.name} onChange={(e) => f.set({ name: e.target.value })} /></Field>
    <Field label="Your pitch to them" hint="One sentence on what you do and why it matters to them."><textarea className="txt" rows={3} maxLength={400} value={f.v.pitch ?? ""} onChange={(e) => f.set({ pitch: e.target.value })} /></Field>
    <h3>Strengths To Lead With</h3><p className="dim">Bullets that show these come first. Pick them in order of importance.</p>{known.map((k) => <label key={k} className="check"><input type="checkbox" checked={f.v.strengths.includes(k)} onChange={(e) => f.set({ strengths: e.target.checked ? [...f.v.strengths, k] : f.v.strengths.filter((x) => x !== k) })} />{k}{f.v.strengths.includes(k) && <span className="dim">{f.v.strengths.indexOf(k) + 1}</span>}</label>)}{!known.length && <p className="dim">Add strengths to your bullets first, under “Prepare it for an interview.”</p>}
    <Actions busy={f.busy} error={f.error} /></form>;
}
