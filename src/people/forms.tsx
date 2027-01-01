import { useId, useState, type FormEvent } from "react";
import { useApp } from "../app-context.ts";
import { Field } from "../career/Forms.tsx";
import { api, type Person, type Place } from "../data.ts";
import { DealPicker, soldAt } from "../deals/crew.tsx";
import { companies, key, placesOf, readYears, sameName, titles } from "./logic.ts";

type Draft = { company: string; title: string; from: string; to: string };
const blank: Draft = { company: "", title: "", from: "", to: "" };
const toDraft = (x: Place): Draft => ({ company: x.company, title: x.title ?? "", from: x.from_year ? String(x.from_year) : "", to: x.still ? "Now" : x.to_year ? String(x.to_year) : "" });
const bare = ({ company, title, from_year, to_year, still }: Place) => ({ company, title, from_year, to_year, still });

/** The owner's companies, newest first. Typing a new one is the last choice. */
export function CompanyField({ value, onChange, skip = [], none, label = "Company", extra }: { value: string; onChange: (v: string) => void; skip?: string[]; none?: string; label?: string; extra?: { value: string; label: string } }) {
  const { s } = useApp();
  const list = companies(s).reverse().filter((c) => !skip.some((x) => key(x) === c.key)), known = list.find((c) => c.key === key(value));
  const id = useId(), [typing, setTyping] = useState(!list.length || (!!value && !known && value !== extra?.value)), NEW = "\n"; // can't clash with a typed name
  return <><div className="field"><label htmlFor={id}>{label}</label><select id={id} className="txt" value={typing ? NEW : known?.name ?? value} onChange={(e) => { const v = e.target.value; setTyping(v === NEW); onChange(v === NEW ? "" : v); }}>
    {none !== undefined && <option value="">{none}</option>}{list.map((c) => <option key={c.key} value={c.name}>{c.name}</option>)}<option value={NEW}>Add a company…</option>{extra && <option value={extra.value}>{extra.label}</option>}</select></div>
    {typing && <input className="txt" style={{ marginTop: 8 }} aria-label="Company name" placeholder="Company name" maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} />}</>;
}

/** One field. The only suggestions are titles the owner has already typed for someone.
 * They stay open until one is picked: closing them on the way to Save would move the button and lose the tap. */
export function TitleField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { s } = useApp();
  const [typing, setTyping] = useState(false), id = useId(), q = value.trim().toLowerCase();
  const hits = typing && q ? titles(s.places).filter((t) => t.toLowerCase().includes(q) && t.toLowerCase() !== q).slice(0, 5) : [];
  return <div>
    <label className="field" htmlFor={id}><span>Job title</span><input id={id} className="txt" autoComplete="off" maxLength={200} value={value} onChange={(e) => { setTyping(true); onChange(e.target.value); }} /></label>
    {hits.length > 0 && <div className="hints" role="group" aria-label="Job titles you've added"><small>Job titles you've added</small>{hits.map((t) => <button key={t} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(t); setTyping(false); }}>{t}</button>)}</div>}
  </div>;
}

function useSaving() {
  const { setDirty } = useApp();
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const save = (work: () => Promise<void>, then: () => void) => { setBusy(true); setError(""); work().then(then, (e: Error) => { setError(e.message); setBusy(false); }); };
  return { error, setError, busy, save, touch: () => { setDirty(true); setError(""); } };
}
const Buttons = ({ busy, error, label = "Save", cancel, children }: { busy: boolean; error: string; label?: string; cancel: () => void; children?: React.ReactNode }) => <>{error && <p className="error" role="alert">{error}</p>}
  <div className="row" style={{ marginTop: 26 }}><button className="btn" disabled={busy}>{busy ? "Saving…" : label}</button><button type="button" className="btn q" onClick={cancel}>Cancel</button>{children}</div></>;

/** Name, company, job title. `bullet` is the one the owner was choosing people for, so they're put on it. */
export function AddPerson({ bullet }: { bullet?: string }) {
  const { s, open, close, run } = useApp(), f = useSaving();
  const mine = companies(s).filter((c) => c.mine), [id] = useState(() => crypto.randomUUID());
  const [deals, setDeals] = useState(new Set<string>()), [name, setName] = useState(""), [company, setCompany] = useState((mine.findLast((c) => c.now) ?? mine.at(-1))?.name ?? ""), [title, setTitle] = useState(""), [pick, setPick] = useState<string>();
  const twins = sameName(s.people, name), same = pick === "new" ? undefined : twins.find((p) => p.id === pick) ?? twins[0], theirs = same ? placesOf(s, same.id) : [], has = !!same && theirs.some((x) => key(x.company) === key(company)), first = same?.name.trim().split(/\s+/)[0];
  const at = (p: Person) => { const l = placesOf(s, p.id).map((x) => x.company); return l.length ? `at ${new Intl.ListFormat("en").format(l)}` : p.left_off ? "left off the People page" : "with no company yet"; };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (has) return f.setError(`${first} is already at ${company.trim()}. Choose another company.`);
    if (same && !company.trim()) return f.setError(`Choose a company to add to ${first}.`);
    const place = company.trim() ? [{ company: company.trim(), title }] : [], to = same?.id ?? id;
    f.save(() => run(async () => {
      if (same) await api("PUT", `people/${same.id}`, { ...same, left_off: false, places: [...theirs.map(bare), ...place] });
      else await api("POST", "people", { id, name, relationship: place.length ? null : title, places: place });
      if (bullet) await api("PUT", `accomplishments/${bullet}/people/${to}`, { on: true });
      if (deals.size) await api("PUT", "deal-people", { add: [...deals].map((deal_id) => ({ deal_id, person_id: to })) });
    }, same ? `Added to ${first}` : "Saved"), () => open(bullet ? { t: "accomplishment", id: bullet } : { t: "person", id: to }));
  };
  return <form onSubmit={submit}>
    <h2>Add A Person</h2>
    <Field label="Name"><input className="txt" required maxLength={200} autoComplete="off" value={name} onChange={(e) => { f.touch(); setName(e.target.value); setPick(undefined); }} /></Field>
    {twins.length > 0 && <div className="twin" role="status"><p>{twins.length === 1 ? `${twins[0].name} is already here, ${at(twins[0])}.` : `You already have ${twins.length} people called ${twins[0].name}.`}</p>
      {twins.map((p) => <button key={p.id} type="button" aria-pressed={same?.id === p.id} onClick={() => setPick(p.id)}>{twins.length === 1 ? "Same person. Add a company to them" : `The one ${at(p)}. Add a company to them`}</button>)}
      <button type="button" aria-pressed={!same} onClick={() => setPick("new")}>A different person with the same name</button></div>}
    <CompanyField value={company} onChange={(v) => { f.touch(); setCompany(v); }} />
    {has && <p style={{ marginTop: 8 }}>{first} is already at {company.trim()}. Choose another company.</p>}
    <TitleField value={title} onChange={(v) => { f.touch(); setTitle(v); }} />
    {(deals.size > 0 || soldAt(s, company)) && <div className="field"><span>Deals you worked on together</span><DealPicker inForm className="wide" name={name.trim() || "this person"} value={deals} save={(v) => { f.touch(); setDeals(v); }} /></div>}
    <Buttons busy={f.busy} error={f.error} label={same ? `Save to ${first}` : "Save"} cancel={() => (bullet ? open({ t: "accomplishment", id: bullet }) : close())} />
  </form>;
}

export function AddCompany({ person: p }: { person: Person }) {
  const { s, open, run } = useApp(), f = useSaving(), theirs = placesOf(s, p.id), back = () => open({ t: "person", id: p.id });
  const [company, setCompany] = useState(""), [title, setTitle] = useState(theirs.length ? "" : p.relationship ?? "");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!company.trim()) return f.setError("Choose a company first.");
    if (theirs.some((x) => key(x.company) === key(company))) return f.setError(`${p.name} is already at ${company.trim()}.`);
    f.save(() => run(() => api("PUT", `people/${p.id}`, { ...p, left_off: false, places: [...theirs.map(bare), { company, title }] }), "Company added"), back);
  };
  return <form onSubmit={submit}>
    <h2>{theirs.length ? "Add Another Company" : "Add A Company"}</h2>
    <p style={{ marginTop: 8 }}>For {p.name}.{theirs.length > 0 && ` Already at ${new Intl.ListFormat("en").format(theirs.map((x) => x.company))}.`}</p>
    <CompanyField value={company} none="Choose a company" skip={theirs.map((x) => x.company)} onChange={(v) => { f.touch(); setCompany(v); }} />
    <TitleField value={title} onChange={(v) => { f.touch(); setTitle(v); }} />
    <Buttons busy={f.busy} error={f.error} cancel={back} />
  </form>;
}

export function EditPerson({ person: p }: { person: Person }) {
  const { s, open, close, run } = useApp(), f = useSaving(), was = placesOf(s, p.id);
  const [name, setName] = useState(p.name), [off, setOff] = useState(p.left_off);
  const [list, setList] = useState(() => (was.length ? was.map(toDraft) : [{ ...blank, title: p.relationship ?? "" }]).map((d, n) => ({ ...d, n })));
  const set = (n: number, patch: Partial<Draft>) => { f.touch(); setList((l) => l.map((x) => (x.n === n ? { ...x, ...patch } : x))); };
  const real = list.filter((x) => x.company.trim());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (new Set(real.map((x) => key(x.company))).size < real.length) return f.setError("Each company can only be there once.");
    const lost = list.find((x) => !x.company.trim() && (x.from.trim() || x.to.trim() || (real.length && x.title.trim())));
    if (lost) return f.setError("Choose a company for each job title and set of years.");
    const places: Omit<Place, "id" | "person_id">[] = [];
    for (const x of real) { const y = readYears(x.from, x.to); if (typeof y === "string") return f.setError(`${x.company}: ${y}`); places.push({ company: x.company, title: x.title, ...y }); }
    f.save(() => run(() => api("PUT", `people/${p.id}`, { ...p, name, places, left_off: !places.length && off, relationship: places.length ? p.relationship : list[0]?.title ?? p.relationship }), "Saved"), () => open({ t: "person", id: p.id }));
  };
  const remove = () => {
    const { updated_at: _, ...again } = p, bullets = s.together.filter((x) => x.person_id === p.id).map((x) => x.accomplishment_id), add = s.crew.filter((x) => x.person_id === p.id);
    f.save(() => run(() => api("DELETE", `people/${p.id}`), "Removed. Your journal entries haven't changed", async () => { await api("POST", "people", { ...again, places: was.map(bare), bullets }); if (add.length) await api("PUT", "deal-people", { add }); }), close);
  };
  return <form onSubmit={submit}>
    <h2>Edit Person</h2>
    <Field label="Name"><input className="txt" required maxLength={200} value={name} onChange={(e) => { f.touch(); setName(e.target.value); }} /></Field>
    {list.map((x, i) => <fieldset key={x.n} className="job"><legend>{x.company.trim() || "Company"}</legend>
      <CompanyField value={x.company} none={real.length ? "Choose a company" : "No company yet"} skip={list.filter((y) => y.n !== x.n && y.company.trim()).map((y) => y.company)} onChange={(company) => set(x.n, { company })} />
      <TitleField value={x.title} onChange={(title) => set(x.n, { title })} />
      <div className="years"><Field label="From (optional)"><input className="txt" inputMode="numeric" maxLength={4} placeholder="2022" value={x.from} onChange={(e) => set(x.n, { from: e.target.value })} /></Field>
        <Field label="To (optional)"><input className="txt" maxLength={7} placeholder="Now" value={x.to} onChange={(e) => set(x.n, { to: e.target.value })} /></Field></div>
      {list.length > 1 && <button type="button" className="lk" style={{ marginTop: 8, minHeight: 44 }} aria-label={`Take off ${x.company.trim() || `company ${i + 1}`}`} onClick={() => { f.touch(); setList(list.filter((y) => y.n !== x.n)); }}>Take off this company</button>}</fieldset>)}
    <button type="button" className="lk" style={{ marginTop: 14, minHeight: 44 }} onClick={() => { f.touch(); setList([...list, { ...blank, n: Math.max(-1, ...list.map((y) => y.n)) + 1 }]); }}>Add another company</button>
    {!real.length && <label className="check"><input type="checkbox" checked={off} onChange={(e) => { f.touch(); setOff(e.target.checked); }} />Leave them off the People page</label>}
    <Buttons busy={f.busy} error={f.error} cancel={() => open({ t: "person", id: p.id })}><button type="button" className="btn q" disabled={f.busy} onClick={remove}>Remove person</button></Buttons>
  </form>;
}
