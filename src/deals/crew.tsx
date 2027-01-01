import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useApp } from "../app-context.ts";
import { api, plural, short, today, type Person, type State } from "../data.ts";
import { key, sameName, titleOf } from "../people/logic.ts";
import { leafName, leaves, leafYears, lookalike, usd, type Leaf } from "./logic.ts";

type Link = State["crew"][number];
/** Someone typed into a deal's dropdown. They join People when it's saved. */
export type Fresh = { id: string; name: string; title: string };
const without = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
/** Saves only what changed, and can take it back. */
function useLinks() {
  const { s, run } = useApp();
  const save = (add: Link[], remove: Link[], fresh: object[] = []) => run(() => api("PUT", "deal-people", { add, remove, fresh }), "Saved", async () => { await api("PUT", "deal-people", { add: remove, remove: add }); for (const p of fresh as { id: string }[]) await api("DELETE", `people/${p.id}`); });
  return {
    deals: (person_id: string, was: Set<string>, now: Set<string>) => save(without(now, was).map((deal_id) => ({ deal_id, person_id })), without(was, now).map((deal_id) => ({ deal_id, person_id }))),
    people: (deal_id: string, was: Set<string>, now: Set<string>, fresh: Fresh[]) => save(without(now, was).map((person_id) => ({ deal_id, person_id })), without(was, now).map((person_id) => ({ deal_id, person_id })), newPeople(fresh, companyOf(s, deal_id))),
  };
}
const onDeal = (s: State, deal: string) => new Set(s.crew.filter((x) => x.deal_id === deal).map((x) => x.person_id)), withPerson = (s: State, person: string) => new Set(s.crew.filter((x) => x.person_id === person).map((x) => x.deal_id));

/** A dropdown with ticks and its own Save. On a phone it comes up from the bottom. Closing it with unsaved ticks asks first.
 * `inForm` means the form around it does the saving, so it leaves the form's own unsaved warning alone. */
function Drop({ text, name, className = "", end = false, inForm = false, start, save, foot, children }: { text: ReactNode; name: string; className?: string; end?: boolean; inForm?: boolean; start: Set<string>; save: (on: Set<string>) => Promise<unknown> | void; foot: (n: number) => string; children: (on: Set<string>, set: (s: Set<string>) => void) => ReactNode }) {
  const { setDirty } = useApp(), [on, setOn] = useState<Set<string>>(), [error, setError] = useState(""), [busy, setBusy] = useState(false), box = useRef<HTMLDivElement>(null), open = !!on, was = useRef(start);
  const changed = !!on && (without(on, was.current).length > 0 || without(was.current, on).length > 0);
  const show = () => { was.current = start; setError(""); setOn(start); }, shut = () => { setOn(undefined); setBusy(false); box.current?.querySelector("button")?.focus({ preventScroll: true }); };
  const leave = () => { if (busy || (changed && !confirm("You have changes that aren't saved. Leave without saving?"))) return false; if (changed && !inForm) setDirty(false); shut(); return true; };
  const latest = useRef(leave); latest.current = leave;
  useEffect(() => {
    if (!open) return;
    const panel = box.current!.querySelector(".dd-p")!, grew = new ResizeObserver(() => panel.scrollIntoView({ block: "nearest" })); grew.observe(panel); // so Save is never below the screen
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && !latest.current()) { e.preventDefault(); e.stopPropagation(); } }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); latest.current(); } };
    addEventListener("click", out, true); addEventListener("keydown", esc, true); return () => { grew.disconnect(); removeEventListener("click", out, true); removeEventListener("keydown", esc, true); };
  }, [open]);
  const set = (n: Set<string>) => { setOn(n); if (!inForm) setDirty(without(n, was.current).length > 0 || without(was.current, n).length > 0); };
  const done = async () => { if (!changed) return shut(); setBusy(true); setError(""); try { await save(on!); shut(); } catch (e) { setError((e as Error).message); setBusy(false); } };
  return <div className={`dd ${end ? "end" : ""}`} ref={box}><button type="button" className={`dd-b ${className}`} aria-label={name} aria-expanded={open} onClick={() => (open ? leave() : show())}>{text}</button>
    {on && <><div className="dd-s" onClick={leave} /><div className="dd-p page" role="group" aria-label={name}>{children(on, set)}{error && <p className="error" role="alert">{error}</p>}<div className="dd-f"><b>{foot(on.size)} chosen</b><button type="button" className="btn" disabled={busy} onClick={done}>{busy ? "Saving…" : "Save"}</button></div></div></>}</div>;
}
function Tick({ on, some = false, set, children, name }: { on: boolean; some?: boolean; set: () => void; children?: ReactNode; name?: string }) {
  return <label className="tk"><input type="checkbox" aria-label={name} checked={on} ref={(e) => { if (e) e.indeterminate = some && !on; }} onChange={set} />{children}</label>;
}

/** Company, then year, then customer and product. Ticking a parent ticks everything under it. */
function Tree({ on, setOn }: { on: Set<string>; setOn: (s: Set<string>) => void }) {
  const { s } = useApp(), all = leaves(s, today()), [q, setQ] = useState(""), find = q.trim().toLowerCase(), list = find ? all.filter((d) => leafName(d).toLowerCase().includes(find)) : all;
  const companies = [...new Set(all.map((d) => d.company))], [shown, setShown] = useState(() => new Set([...companies, `${all[0]?.company}/${leafYears(all)[0]}`]));
  const flip = (l: Leaf[]) => { const n = new Set(on), every = l.every((d) => n.has(d.id)); l.forEach((d) => (every ? n.delete(d.id) : n.add(d.id))); setOn(n); }, fold = (k: string) => { const n = new Set(shown); if (!n.delete(k)) n.add(k); setShown(n); };
  const branch = (k: string, title: string, l: Leaf[], inside: ReactNode, depth: string) => { const n = l.filter((d) => on.has(d.id)).length, out = !!find || shown.has(k); return <div key={k} className={depth}><div className="br"><button type="button" className="ar" aria-expanded={out} aria-label={`${out ? "Hide" : "Show"} ${title}`} onClick={() => fold(k)}><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.200" aria-hidden="true"><path d={out ? "M2 5l5 5 5-5" : "M5 2l5 5-5 5"} /></svg></button><Tick on={n === l.length} some={n > 0} set={() => flip(l)}><b>{title}</b><span>{n} of {l.length}</span></Tick></div>{out && inside}</div>; };
  return <><input className="txt" aria-label="Find a deal" placeholder="Find a customer or product" value={q} onChange={(e) => setQ(e.target.value)} /><div className="dd-l">
    {companies.map((c) => { const mine = list.filter((d) => d.company === c), years = leafYears(mine); return mine.length > 0 && branch(c, c, mine, years.map((y) => { const l = mine.filter((d) => d.year === y); return branch(`${c}/${y}`, y, l, <div className="lv3">{l.map((d) => <Tick key={d.id} on={on.has(d.id)} set={() => flip([d])}><span>{d.name}{d.product && <em> | {d.product}</em>}{lookalike(d, all) && <small>{d.on ? `Closed ${short(d.on)}` : ""}</small>}</span></Tick>)}</div>, "lv2"); }), "lv1"); })}
    {!list.length && <p className="dim" style={{ padding: "14px 0" }}>No deals match.</p>}</div></>;
}

const Down = () => <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.200" aria-hidden="true"><path d="M2 5l5 5 5-5" /></svg>;

/** Every deal, to tick the ones someone worked on. */
export function DealPicker({ value, save, name, className, inForm }: { value: Set<string>; save: (s: Set<string>) => Promise<unknown> | void; name: string; className?: string; inForm?: boolean }) {
  const text = value.size ? plural(value.size, "deal") : "Choose deals";
  return <Drop className={className} inForm={inForm} name={`Deals with ${name}: ${text}`} start={value} save={save} foot={(n) => plural(n, "deal")} text={<>{text}<Down /></>}>{(on, setOn) => <Tree on={on} setOn={setOn} />}</Drop>;
}
export function PersonDeals({ p, className }: { p: Person; className?: string }) {
  const { s } = useApp(), links = useLinks(), mine = withPerson(s, p.id);
  return <DealPicker className={className} name={p.name} value={mine} save={(v) => links.deals(p.id, mine, v)} />;
}
/** Whether the owner had any deals at a company. Only those get the dropdown. */
export const soldAt = (s: State, company: string) => leaves(s, today()).some((d) => key(d.company) === key(company));

/** Everyone, to tick who worked on a deal. Someone new needs a name and whatever job title the owner types. */
function PeopleList({ on, setOn, fresh, setFresh, company }: { on: Set<string>; setOn: (s: Set<string>) => void; fresh: Fresh[]; setFresh: (f: Fresh[]) => void; company: string }) {
  const { s } = useApp(), [name, setName] = useState(""), [title, setTitle] = useState(""), [error, setError] = useState(""), a = useId(), b = useId();
  const list = [...s.people.filter((p) => !p.left_off || on.has(p.id)).map((p) => ({ id: p.id, name: p.name, title: titleOf(s, p) ?? "" })), ...fresh], [adding, setAdding] = useState(!list.length);
  const put = () => {
    const n = name.trim();
    if (!n) return setError("Type a name first.");
    if (sameName(s.people, n).length || fresh.some((x) => key(x.name) === key(n))) return setError(`${n} is already on your list. If this is someone else with the same name, add them on the People page.`);
    const id = crypto.randomUUID(); setFresh([...fresh, { id, name: n, title: title.trim() }]); setOn(new Set([...on, id])); setName(""); setTitle(""); setError(""); setAdding(false);
  };
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); put(); } };
  if (adding) return <div className="dd-n"><h3>Add Someone New</h3><label htmlFor={a}>Name</label><input id={a} className="txt" autoComplete="off" maxLength={200} value={name} onKeyDown={enter} onChange={(e) => { setName(e.target.value); setError(""); }} /><label htmlFor={b}>Job title</label><input id={b} className="txt" autoComplete="off" maxLength={200} value={title} onKeyDown={enter} onChange={(e) => setTitle(e.target.value)} />{error && <p className="error" role="alert">{error}</p>}<p className="dim">They join People{company && ` under ${company}`} when you save.</p><div className="row"><button type="button" className="btn q" onClick={put}>Add them</button>{list.length > 0 && <button type="button" className="lk" onClick={() => { setAdding(false); setError(""); }}>Back to the list</button>}</div></div>;
  return <><div className="dd-l">{list.map((x) => <Tick key={x.id} on={on.has(x.id)} set={() => { const n = new Set(on); if (!n.delete(x.id)) n.add(x.id); setOn(n); }}><span>{x.name}{x.title && <small>{x.title}</small>}</span></Tick>)}</div><button type="button" className="lk dd-new" onClick={() => setAdding(true)}>Add someone new</button></>;
}
function PeoplePicker({ value, had = [], save, company, name, text, className, end, inForm }: { value: Set<string>; had?: Fresh[]; save: (on: Set<string>, fresh: Fresh[]) => Promise<unknown> | void; company: string; name: string; text: ReactNode; className?: string; end?: boolean; inForm?: boolean }) {
  const [fresh, setFresh] = useState(had);
  return <Drop className={className} end={end} inForm={inForm} name={`People on ${name}`} start={value} foot={(n) => plural(n, "person", "people")} text={text} save={async (on) => { const kept = fresh.filter((f) => on.has(f.id)); await save(on, kept); setFresh(inForm ? kept : []); }}>{(on, setOn) => <PeopleList on={on} setOn={setOn} fresh={fresh} setFresh={setFresh} company={company} />}</Drop>;
}
const companyOf = (s: State, deal: string) => leaves(s, today()).find((d) => d.id === deal)?.company ?? "";
const Names = ({ ids, fresh = [] }: { ids: Set<string>; fresh?: Fresh[] }) => { const { s, open } = useApp(); return <>{s.people.filter((p) => ids.has(p.id)).map((p) => <div key={p.id} className="pl"><button type="button" className="lk" onClick={() => open({ t: "person", id: p.id })}>{p.name}</button>{titleOf(s, p) && <small>{titleOf(s, p)}</small>}</div>)}{fresh.map((p) => <div key={p.id} className="pl"><b>{p.name}</b>{p.title && <small>{p.title}</small>}</div>)}</>; };

/** The person button on each row of the Deals page, and the names under the customer. */
export function RowPeople({ deal, name }: { deal: string; name: string }) {
  const { s } = useApp(), links = useLinks(), mine = onDeal(s, deal), n = mine.size;
  return <PeoplePicker value={mine} save={(v, f) => links.people(deal, mine, v, f)} company={companyOf(s, deal)} name={`${name}: ${n || "none yet"}`} end className={n ? "rp has" : "rp"} text={<><svg width="20" height="20" viewBox="0 0 21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M8.500 9.500a3 3 0 100-6 3 3 0 000 6zM3 17.500c0-3 2.200-5 5.500-5s5.500 2 5.500 5" />{!n && <path d="M17 6v6M14 9h6" />}</svg>{n > 0 && n}</>} />;
}
export const NamesOn = ({ deal }: { deal: string }) => { const { s } = useApp(), on = onDeal(s, deal); return on.size ? <small className="on-it">{s.people.filter((p) => on.has(p.id)).map((p) => p.name).join(", ")}</small> : null; };

/** Inside a deal. */
export function Crew({ deal, name }: { deal: string; name: string }) {
  const { s } = useApp(), links = useLinks(), mine = onDeal(s, deal);
  return <><h3>Who Worked On It With You?</h3><Names ids={mine} /><PeoplePicker value={mine} save={(v, f) => links.people(deal, mine, v, f)} company={companyOf(s, deal)} name={name} className="wide" text={<>{mine.size ? "Change people" : "Choose people"}<Down /></>} /></>;
}
/** On the form that adds a deal. They're saved with it. */
export function CrewField({ company, ids, fresh, set }: { company: string; ids: Set<string>; fresh: Fresh[]; set: (ids: Set<string>, fresh: Fresh[]) => void }) {
  return <><h3>Who's On It With You?</h3><Names ids={ids} fresh={fresh} /><PeoplePicker inForm value={ids} had={fresh} save={set} company={company} name="this deal" className="wide" text={<>{ids.size ? "Change people" : "Choose people"}<Down /></>} /></>;
}
export const crewBody = (deal_id: string, ids: Set<string>, fresh: Fresh[], company: string) => ({ add: [...ids].map((person_id) => ({ deal_id, person_id })), fresh: newPeople(fresh, company) });
const newPeople = (fresh: Fresh[], company: string) => fresh.map(({ id, name, title }) => ({ id, name, relationship: company ? null : title, places: company ? [{ company, title }] : [] }));

/** Inside a person. */
export function DealsWith({ p }: { p: Person }) {
  const { s, open } = useApp(), ids = withPerson(s, p.id), mine = leaves(s, today()).filter((d) => ids.has(d.id)).sort((a, b) => (b.on ?? "9").localeCompare(a.on ?? "9"));
  if (!mine.length && !s.places.some((x) => x.person_id === p.id && soldAt(s, x.company))) return null;
  return <><h3>Deals You Worked On Together</h3>{mine.length > 0 && <p style={{ marginBottom: 12 }}>{plural(mine.length, "deal")} {mine.some((d) => d.size !== null) ? <>worth {usd(mine.reduce((t, d) => t + (d.size ?? 0), 0))} Net ACV</> : "lost"}{mine.some((d) => d.size !== null) && mine.some((d) => d.size === null) && `, not counting ${mine.filter((d) => d.size === null).length} lost`}.</p>}<PersonDeals p={p} className="wide" />
    {leafYears(mine).map((y) => <div key={y} className="grp"><h4>{y}</h4>{mine.filter((d) => d.year === y).map((d) => <button key={d.id} className="li" onClick={() => open({ t: d.t, id: d.id })}><span>{leafName(d)}</span><b>{d.size === null ? "Lost" : usd(d.size)}</b></button>)}</div>)}</>;
}
