import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Field } from "../career/Forms.tsx";
import { reads } from "../career/years.ts";
import { api, headline, plural, short, today, type Past } from "../data.ts";
import { NeedRole, roleOn } from "./forms.tsx";
import { Crew } from "./crew.tsx";
import { settle, UpliftPick, type Choice } from "./Uplift.tsx";
import { detailOf } from "../portfolio/customers.ts";
import { PovPick } from "./Losses.tsx";
import { Money, Term } from "./Money.tsx";
import { DESCRIBE, looksNamed, NAMED, amount, commas, full, last, named, povSays, RATES_FROM, readPast, rounded, termSays, typeName, TYPES, upliftSays, rateFor, usd, type PastRow } from "./logic.ts";

/** How this customer is sorted on the portfolio's customer list. */
export function OnTheList({ name }: { name: string }) {
  const { s, open } = useApp(), d = detailOf(s, name);
  return <><h3>On Your Customer List</h3><div className="li"><span>{d ? d.industry : "No industry yet"}<small>{d ? [d.fortune && `Fortune ${d.fortune}`, d.revenue && `${d.revenue} revenue`].filter(Boolean).join(", ") || "No size given" : "An optional page of your portfolio"}</small></span><button className="lk" onClick={() => open({ t: "customer-detail", id: name })}>{d ? "Change" : "Add details"}</button></div></>;
}

type Picked = PastRow & { id: string; typed?: string };
export function PastDeals() {
  const { s, run, close, setDirty } = useApp();
  const [text, setText] = useState(""), [rows, setRows] = useState<Picked[]>(), [zero, setZero] = useState(0), [role, setRole] = useState(roleOn(s.roles, today())), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  if (!s.roles.length) return <NeedRole />;
  const read = (t: string) => { const all = readPast(t), r = all.filter((x) => x.size !== 0); if (!r.length) return setError(all.length ? "Every deal here is worth $0, so there's nothing to add." : "Paste at least one deal: customer description, size, close date."); setZero(all.length - r.length); setError(""); setDirty(true); setRows(r.map((x) => ({ ...x, id: crypto.randomUUID() }))); };
  if (!rows) return <><h2>Add Past Deals</h2><p style={{ marginTop: 10 }}>For deals you won before you started tracking them here. One per line: customer description, size, close date. Add a product if you like. Describe each customer, and leave out company names.</p>
    <Field label="Your deals" hint="Paste straight from a spreadsheet, or type them."><textarea className="txt" rows={9} spellCheck={false} placeholder={"Regional freight carrier, $420K, 3/29/2024\nNational snack maker, 1.2M, 11/15/2023, Product B"} value={text} onChange={(e) => { setDirty(true); setText(e.target.value); }} /></Field>
    <Field label="Or choose a CSV file"><input className="txt" style={{ padding: 11 }} type="file" accept=".csv,.tsv,.txt,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 2e6) return setError("That file is too big. Try one under 2 MB."); f.text().then(read, () => setError("I couldn't read that file.")); }} /></Field>
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 16 }} disabled={!text.trim()} onClick={() => read(text)}>Check them</button></>;
  const set = (id: string, p: Partial<Picked>) => { setError(""); setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r))); }, same = (a: Pick<PastRow, "name" | "size" | "product" | "on">, b: Pick<PastRow, "name" | "size" | "product" | "on">) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase() && (a.on && b.on ? a.on === b.on && rounded(a.size ?? 0) === rounded(b.size ?? 0) && (!a.product || !b.product || a.product.trim().toLowerCase() === b.product.trim().toLowerCase()) : a.product.trim().toLowerCase() === b.product.trim().toLowerCase());
  const issue = (r: Picked, i: number) => (!r.name.trim() ? "Needs a customer description." : looksNamed(r.name) ? NAMED : !r.size ? "Needs a size." : r.on && r.on > today() ? "The close date is in the future." : r.unread && !r.on ? `I couldn't read the date "${r.unread}". Pick it above.` : s.deals.some((d) => d.outcome === "won" && d.name.trim().toLowerCase() === r.name.trim().toLowerCase() && last(d).on === r.on) ? "You already track this deal. Remove it, or it counts twice." : s.past.some((d) => same(d, r)) ? "You already have this one. Remove it unless it's a separate deal." : rows.slice(0, i).some((x) => same(x, r)) ? "Listed twice. Remove one unless they're separate deals." : "");
  const save = () => {
    if (rows.some((r) => !r.name.trim() || !r.size)) return setError("Every deal needs a customer description and a size.");
    if (rows.some((r) => r.on && r.on > today())) return setError("A close date can't be in the future.");
    setBusy(true); setError("");
    run(() => api("POST", "past", { deals: rows.map(({ id, name, size, on, product }) => ({ id, name, size, on, product, role_id: on ? roleOn(s.roles, on) : role })) }), `${plural(rows.length, "past deal")} added`).then(close, (e: Error) => { setError(e.message); setBusy(false); });
  };
  return <><h2>{plural(rows.length, "deal")}, worth {usd(rows.reduce((t, r) => t + (r.size ?? 0), 0))}</h2><p style={{ marginTop: 10 }}>Fix anything that looks wrong.{zero > 0 && ` ${plural(zero, "$0 deal")} left out.`}</p>
    {s.roles.length > 1 && rows.some((r) => !r.on) && <Field label={rows.some((r) => r.on) ? "Which job were the ones with no date from?" : "Which job were these from?"}><select className="txt" value={role} onChange={(e) => setRole(e.target.value)}>{s.roles.map((r) => <option key={r.id} value={r.id}>{r.title}, {r.company}</option>)}</select></Field>}
    {rows.map((r, i) => <div key={r.id} style={{ borderTop: "1px solid var(--line)", padding: "14px 0", marginTop: 14 }}><input className="txt" aria-label={`Customer description ${i + 1}`} maxLength={100} value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} />
      <div className="row" style={{ marginTop: 8 }}><Money style={{ flex: "1 1 110px", width: "auto" }} aria-label={`Net ACV ${i + 1}`} value={r.typed ?? (r.size ? commas(r.size) : "")} set={(typed) => set(r.id, { typed, size: amount(typed) || null })} /><input className="txt" style={{ flex: "1 1 150px", width: "auto" }} aria-label={`Close date ${i + 1}`} type="date" max={today()} value={r.on ?? ""} onChange={(e) => set(r.id, { on: e.target.value || null })} /><input className="txt" style={{ flex: "2 1 170px", width: "auto" }} aria-label={`Product ${i + 1}`} placeholder="Product, if you like" maxLength={200} value={r.product} onChange={(e) => set(r.id, { product: e.target.value })} /></div>
      <div className="row" style={{ marginTop: 6 }}><span className="sp" /><button className="lk" aria-label={`Remove deal ${i + 1}`} onClick={() => { const left = rows.filter((x) => x.id !== r.id); setRows(left.length ? left : undefined); }}>Remove</button></div>{issue(r, i) && <p><b>{issue(r, i)}</b></p>}</div>)}
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 18 }} disabled={busy} onClick={save}>{busy ? "Saving…" : `Save ${plural(rows.length, "deal")}`}</button></>;
}

export function PastView({ d }: { d: Past }) {
  const { s, open } = useApp();
  const bullets = s.accomplishments.filter((a) => a.opportunity_id === d.id), entries = s.notes.filter((n) => !n.hidden_at && named(n.raw_text, d));
  return <><h2 className="acct">{d.name}</h2><div className="amt">{full(d.size)}</div><p className="dim" style={{ marginTop: 6 }}>{d.product && `${d.product}. `}{d.type && `${typeName(d.type)}. `}{termSays(d.years)}{upliftSays(d)}{d.on ? `Won ${short(d.on)}. It counts in your ${d.on.slice(0, 4)} total${d.on >= RATES_FROM ? " and win rate." : `. Win rates start in ${RATES_FROM.slice(0, 4)}, the first year with your losses.`}${povSays(d.pov, d.on, true)}` : "No close date yet, so it isn't in any year's total."}</p>{d.uplift === null && rateFor(s.uplifts, d.on, d.years) !== null && <p style={{ marginTop: 10 }}>Does this amount include the multi-year uplift? <button className="lk" onClick={() => open({ t: "edit-past", id: d.id })}>Say so</button></p>}
    {d.learned ? <p className="pre" style={{ marginTop: 18, fontSize: 20 }}>{d.learned}</p> : <p style={{ marginTop: 18 }}>What do you remember about it? <button className="lk" onClick={() => open({ t: "edit-past", id: d.id })}>Write it down</button></p>}
    <Crew deal={d.id} name={d.name} />
    <h3>{bullets.length ? "In Your Career" : "Worth A Bullet?"}</h3>{bullets.map((a) => <p key={a.id}><button className="lk" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a)}</button></p>)}{!bullets.length && <button className="lk" onClick={() => open({ t: "edit-accomplishment", from: { opportunity_id: d.id, ...(d.on ? { happened_on: d.on, role_id: roleOn(s.roles, d.on) } : {}) } })}>Add it as a career bullet</button>}
    {entries.length > 0 && <><h3>From Your Journal</h3>{entries.map((n) => <div key={n.id} className="ent"><time>{short(n.entry_date)}</time><div><button className="lk" onClick={() => open({ t: "note", id: n.id })}>{headline(n)}</button></div></div>)}</>}
    <OnTheList name={d.name} />
    <button className="btn q" style={{ marginTop: 28 }} onClick={() => open({ t: "edit-past", id: d.id })}>Edit deal</button></>;
}

export function EditPast({ d }: { d: Past }) {
  const { run, open, close, setDirty } = useApp();
  const [v, setV] = useState({ name: d.name, size: commas(Math.round(d.annual ?? d.size)), on: d.on ?? "", product: d.product, learned: d.learned ?? "", pov: d.pov, type: d.type, years: d.years }), [error, setError] = useState("");
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); };
  const { s } = useApp(), [pick, setPick] = useState<Choice>(), was = { years: d.years, on: d.on, uplift: d.uplift }, now = { years: v.years, on: v.on || null, tracked: false }, { uplift } = settle(was, now, rateFor(s.uplifts, now.on, now.years), pick);
  return <form onSubmit={(e) => { e.preventDefault(); run(() => api("PUT", `past/${d.id}`, { ...v, uplift, on: v.on || null, size: amount(v.size), updated_at: d.updated_at }), "Saved").then(() => open({ t: "past", id: d.id }), (x: Error) => setError(x.message)); }}><h2>Edit Past Deal</h2>
    <Field label="Customer description" hint={DESCRIBE}><input className="txt" required maxLength={100} value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
    <Field label="Net ACV"><Money required value={v.size} set={(size) => set({ size })} /></Field>
    <Field label="Type" hint="Renewals stay out of your average deal size."><select className="txt" value={v.type ?? ""} onChange={(e) => set({ type: (e.target.value || null) as Past["type"] })}><option value="">Not said yet</option>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Term value={v.years} set={(years) => set({ years })} />
    <UpliftPick was={was} now={now} amount={amount(v.size)} picked={pick} set={(c) => { setDirty(true); setPick(c); }} />
    <Field label="Was there a POV?"><PovPick value={v.pov} set={(pov) => set({ pov })} /></Field>
    <Field label="Close date" hint="Puts it in that year's total."><input className="txt" type="date" max={today()} value={v.on} onChange={(e) => set({ on: e.target.value })} /></Field>
    <Field label="Product" hint="Put a comma between two."><input className="txt" maxLength={200} value={v.product} onChange={(e) => set({ product: e.target.value })} /></Field>
    <Field label="What you remember" hint="Only you see this."><textarea className="txt" rows={4} maxLength={1000} value={v.learned} onChange={(e) => set({ learned: e.target.value })} /></Field>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row" style={{ marginTop: 20 }}><button className="btn">Save</button><button type="button" className="btn q" onClick={() => { if (confirm(`Delete ${d.name}? Any bullet you made from it stays.`)) run(() => api("DELETE", `deals/${d.id}`), "Deal deleted").then(close, (x: Error) => setError(x.message)); }}>Delete deal</button></div></form>;
}
