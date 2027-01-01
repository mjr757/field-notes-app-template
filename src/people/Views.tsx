import { useMemo, useState } from "react";
import { useApp } from "../app-context.ts";
import { reads } from "../career/years.ts";
import { api, headline, plural, short, type Accomplishment, type Person } from "../data.ts";
import { DealsWith } from "../deals/crew.tsx";
import { named } from "../deals/logic.ts";
import { entriesFor, key, placesOf, placeYears, titleOf } from "./logic.ts";

/** Everything the record knows about one person. */
export function PersonView({ p }: { p: Person }) {
  const { s, open } = useApp();
  const notes = useMemo(() => entriesFor(s.notes, s.people).get(p.id) ?? [], [s.notes, s.people, p.id]);
  const places = placesOf(s, p.id), first = p.name.trim().split(/\s+/)[0], title = titleOf(s, p), bullets = s.accomplishments.filter((a) => s.together.some((x) => x.person_id === p.id && x.accomplishment_id === a.id));
  const deals = s.deals.filter((d) => notes.some((n) => named(n.raw_text, d)) && !s.crew.some((x) => x.deal_id === d.id && x.person_id === p.id)), praise = s.praise.filter((x) => key(x.from_name) === key(p.name));
  const line = [title, places[0]?.company].filter(Boolean).join(" at ");
  return <><h2>{p.name}</h2><p style={{ marginTop: 8, fontSize: 19 }}>{line ? `${line}.` : ""}{p.left_off && <span className="dim"> Left off the People page.</span>}</p>
    <button className="btn q" style={{ marginTop: 16 }} onClick={() => open({ t: "edit-person", id: p.id })}>Edit</button>
    <h3>Where You Worked Together</h3>
    {places.map((x) => { const role = s.roles.find((r) => key(r.company) === key(x.company)); return <div key={x.id} className="pl">{role ? <button className="lk" onClick={() => open({ t: "role", id: role.id })}>{x.company}</button> : <b>{x.company}</b>}<small>{[x.title, placeYears(x)].filter(Boolean).join(", ") || "No job title yet"}</small></div>; })}
    <div className="pl"><button className="lk" onClick={() => open({ t: "add-company", id: p.id })}>{places.length ? "Add another company" : "Add a company"}</button></div>
    <DealsWith p={p} />
    <h3>What You Did Together</h3>
    {bullets.map((a) => <div key={a.id} className="pl"><button className="lk" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a)}</button><small>{[s.roles.find((r) => r.id === a.role_id)?.company, a.happened_on?.slice(0, 4)].filter(Boolean).join(", ")}</small></div>)}
    {!bullets.length && <p className="dim">Nothing yet. Open a bullet and choose {first} under “Who did this with you?”</p>}
    <h3>What You've Written</h3>
    {notes.map((n) => <div key={n.id} className="ent"><time>{short(n.entry_date)}</time><div><button className="lk" onClick={() => open({ t: "note", id: n.id })}>{headline(n)}</button><p className="pre">{n.raw_text}</p></div></div>)}
    {!notes.length && <p className="dim">No entry mentions them yet.</p>}
    {deals.length > 0 && <><h3>Deals In Those Entries</h3>{deals.map((d) => <div key={d.id} className="pl"><button className="lk" onClick={() => open({ t: "deal", id: d.id })}>{d.name}</button><small>{d.outcome === "open" ? "Open" : d.outcome === "won" ? "Won" : "Lost"}</small></div>)}</>}
    <h3>What {first} has said about you</h3>
    {praise.map((x) => <div key={x.id} className="pl"><button className="lk" onClick={() => open({ t: "praise", id: x.id })}>“{x.quote}”</button></div>)}
    {!praise.length && <p className="dim">Nothing saved yet.</p>}
    <button className="lk" style={{ minHeight: 44 }} onClick={() => open({ t: "edit-praise", from: { from_name: p.name, from_role: title || null } })}>Save praise</button></>;
}

/** The optional picker on a bullet. Each choice saves on its own. */
export function Together({ a }: { a: Accomplishment }) {
  const { s, open, run } = useApp();
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const on = new Set(s.together.filter((x) => x.accomplishment_id === a.id).map((x) => x.person_id)), chosen = s.people.filter((p) => on.has(p.id)), here = key(s.roles.find((r) => r.id === a.role_id)?.company ?? "");
  const rest = s.people.filter((p) => !on.has(p.id) && !p.left_off), was = (p: Person) => s.places.some((x) => x.person_id === p.id && key(x.company) === here), near = rest.filter(was), far = rest.filter((p) => !was(p));
  const put = (id: string, yes: boolean) => { setBusy(true); setError(""); const go = (v: boolean) => api("PUT", `accomplishments/${a.id}/people/${id}`, { on: v }); run(() => go(yes), yes ? "Added" : "Taken off this bullet", yes ? undefined : () => go(true)).catch((e: Error) => setError(e.message)).finally(() => setBusy(false)); };
  const option = (p: Person) => { const t = titleOf(s, p); return <option key={p.id} value={p.id}>{t ? `${p.name}, ${t}` : p.name}</option>; }, NEW = "new";
  return <><h3 id="with">Who Did This With You?</h3><p className="dim" style={{ fontSize: 16 }}>Optional. Only you see this.</p>
    {chosen.length > 0 && <div className="row" style={{ gap: 8, marginTop: 12 }}>{chosen.map((p) => <span key={p.id} className="with"><button className="lk" onClick={() => open({ t: "person", id: p.id })}>{p.name}</button><button aria-label={`Take ${p.name} off this bullet`} disabled={busy} onClick={() => put(p.id, false)}>×</button></span>)}</div>}
    <select className="txt" style={{ marginTop: 12 }} aria-labelledby="with" disabled={busy} value="" onChange={(e) => (e.target.value === NEW ? open({ t: "edit-person", bullet: a.id }) : put(e.target.value, true))}>
      <option value="" disabled>{chosen.length ? "Add someone else" : "Choose a person"}</option>{near.map(option)}{near.length > 0 && far.length > 0 ? <optgroup label="Everyone else">{far.map(option)}</optgroup> : far.map(option)}<option value={NEW}>Someone new…</option></select>
    {error && <p className="error" role="alert">{error}</p>}</>;
}
export const linkedTo = (entries: number, bullets: number) => [entries && plural(entries, "entry", "entries"), bullets && plural(bullets, "bullet")].filter(Boolean).join(", ") || "Nothing yet";
