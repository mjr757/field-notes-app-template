import { useEffect, useRef, useState } from "react";
import { useApp } from "../app-context.ts";
import { ASKED, question, Star, YearRow } from "../career/Career.tsx";
import { flagsOf, middleOf, roleYears } from "../career/flags.ts";
import { reads } from "../career/years.ts";
import { AccomplishmentForm, AudienceForm, FlagForm, PraiseForm, ProfileForm, RoleForm } from "../career/Forms.tsx";
import { api, load, long, month, span, today, type Accomplishment, type Open, type Permission, type Praise } from "../data.ts";
import { BringFile, DealView, EditDeal, NewDeal, TargetForm } from "../deals/forms.tsx";
import { DealList } from "../deals/Moves.tsx";
import { CustomerView } from "../deals/Wins.tsx";
import { EditLost, LostView } from "../deals/Losses.tsx";
import { EditPast, PastDeals, PastView } from "../deals/past.tsx";
import { EntryView } from "../journal/EntryView.tsx";
import { Reminder } from "../journal/Reminder.tsx";
import { AddCompany, AddPerson, EditPerson } from "../people/forms.tsx";
import { PersonView, Together } from "../people/Views.tsx";
import { CriterionForm } from "../promotion/Promotion.tsx";
import { CustomerDetailForm, CustomerDetails } from "../portfolio/CustomerDetails.tsx";
import { WordsForm } from "../portfolio/WordsForm.tsx";
import { LATER, SCREENS } from "./Nav.tsx";

export function Drawer({ at }: { at?: Open }) {
  const { close } = useApp();
  const ref = useRef<HTMLElement>(null);
  const key = at ? `${at.t}:${"id" in at ? at.id ?? "new" : "new"}` : "";
  useEffect(() => { if (key) { ref.current?.scrollTo(0, 0); ref.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); } }, [key]);
  if (!at) return null;
  return <><div id="shade" onClick={close} /><aside id="drawer" ref={ref} aria-label="Details"><div className="sty page"><button className="x" onClick={close}>Close</button><Body key={key} at={at} /></div></aside></>;
}

const Gone = () => <p className="dim" style={{ paddingTop: 14 }}>This no longer exists.</p>;
function Body({ at }: { at: Open }) {
  const { s } = useApp();
  switch (at.t) {
    case "edit-role": return <RoleForm role={s.roles.find((r) => r.id === at.id)} />;
    case "edit-accomplishment": return <AccomplishmentForm item={s.accomplishments.find((a) => a.id === at.id)} from={at.from} />;
    case "edit-flags": { const a = s.accomplishments.find((x) => x.id === at.id); return a ? <FlagForm item={a} /> : <Gone />; }
    case "edit-person": { if (!at.id) return <AddPerson bullet={at.bullet} />; const p = s.people.find((x) => x.id === at.id); return p ? <EditPerson person={p} /> : <Gone />; }
    case "add-company": { const p = s.people.find((x) => x.id === at.id); return p ? <AddCompany person={p} /> : <Gone />; }
    case "edit-praise": return <PraiseForm praise={s.praise.find((p) => p.id === at.id)} from={at.from} />;
    case "profile": return <ProfileForm />;
    case "words": return <WordsForm />;
    case "customer-details": return <CustomerDetails />;
    case "customer-detail": return <CustomerDetailForm name={at.id} back={at.back} />;
    case "remind": return <Reminder />;
    case "deal-list": return <DealList title={at.title} groups={at.groups} />;
    case "customer": return <CustomerView name={at.id} />;
    case "new-deal": return <NewDeal />;
    case "past-deals": return <PastDeals />;
    case "past": { const d = s.past.find((x) => x.id === at.id); return d ? <PastView d={d} /> : <Gone />; }
    case "edit-past": { const d = s.past.find((x) => x.id === at.id); return d ? <EditPast d={d} /> : <Gone />; }
    case "lost": { const d = s.lost.find((x) => x.id === at.id); return d ? <LostView d={d} /> : <Gone />; }
    case "edit-lost": { const d = s.lost.find((x) => x.id === at.id); return d ? <EditLost d={d} /> : <Gone />; }
    case "bring-file": return <BringFile />;
    case "target": return <TargetForm at={at.year} />;
    case "edit-audience": { const a = s.audiences.find((x) => x.id === at.id); return a ? <AudienceForm a={a} /> : <Gone />; }
    case "edit-criterion": return <CriterionForm c={s.criteria.find((x) => x.id === at.id)} />;
    case "edit-deal": { const d = s.deals.find((x) => x.id === at.id); return d ? <EditDeal d={d} /> : <Gone />; }
    case "deal": { const d = s.deals.find((x) => x.id === at.id); return d ? <DealView d={d} /> : <Gone />; }
    case "more": return <More />;
    case "note": { const n = s.notes.find((x) => x.id === at.id); return n ? <EntryView note={n} /> : <Gone />; }
    case "accomplishment": { const a = s.accomplishments.find((x) => x.id === at.id); return a ? <BulletView a={a} /> : <Gone />; }
    case "praise": { const p = s.praise.find((x) => x.id === at.id); return p ? <PraiseView p={p} /> : <Gone />; }
    case "person": { const p = s.people.find((x) => x.id === at.id); return p ? <PersonView p={p} /> : <Gone />; }
    case "role": return <RoleView id={at.id} />;
    case "skill": return <><h2>{at.id}</h2><p style={{ font: "600 26px/1.2 var(--head)", marginTop: 12 }}>“{question(at.id)}”</p><List items={s.accomplishments.filter((a) => a.skills.includes(at.id))} /></>;
  }
}

function More() {
  const { close } = useApp();
  return <><h2 style={{ marginBottom: 18 }}>More</h2>{[...SCREENS.filter((x) => LATER.includes(x.id)), SCREENS.at(-1)!].map((x) => <a key={x.id} className="li" style={{ color: "inherit", textDecoration: "none", font: "600 27px/1.4 var(--head)" }} href={`#${x.id}`} onClick={close}>{x.label}</a>)}<button className="li" style={{ font: "600 27px/1.4 var(--head)" }} onClick={() => { close(); dispatchEvent(new Event("open-find")); }}>Find</button></>;
}

function List({ items }: { items: Accomplishment[] }) {
  const { open } = useApp();
  return <div className="mt">{items.map((a) => <button key={a.id} className="li" onClick={() => open({ t: "accomplishment", id: a.id })}><span>{a.starred && <span aria-label="Starred" style={{ color: "var(--accent)" }}>★ </span>}{reads(a)}</span></button>)}</div>;
}
function RoleView({ id }: { id: string }) {
  const { s, open } = useApp();
  const r = s.roles.find((x) => x.id === id);
  if (!r) return <Gone />;
  const list = s.accomplishments.filter((a) => a.role_id === id);
  return <><h2>{r.title}</h2><p className="dim">{r.company}, {span(r)}</p>{r.summary && <p className="pre" style={{ marginTop: 16 }}>{r.summary}</p>}{r.scope && <><h3>Scope</h3><p className="pre">{r.scope}</p></>}{r.grew && <><h3>How You Grew</h3><p className="pre">{r.grew}</p></>}
    <h3>Bullets</h3>{list.length ? <List items={list} /> : <p className="dim">None yet.</p>}
    <div className="row" style={{ marginTop: 26 }}><button className="btn" onClick={() => open({ t: "edit-accomplishment", from: { role_id: id } })}>Add a bullet</button><button className="btn q" onClick={() => open({ t: "edit-role", id })}>Edit role</button></div></>;
}

function BulletView({ a }: { a: Accomplishment }) {
  const { s, open, run, close } = useApp();
  const [error, setError] = useState("");
  const role = s.roles.find((r) => r.id === a.role_id), entry = s.notes.find((n) => n.id === a.journal_entry_id), praise = s.praise.filter((p) => p.accomplishment_id === a.id), deal = s.deals.find((d) => d.id === a.opportunity_id), past = s.past.find((d) => d.id === a.opportunity_id), loss = s.lost.find((d) => d.id === a.opportunity_id), proves = s.criteria.filter((c) => c.evidence.includes(a.id));
  const parts: [string, string | null][] = [["The problem", a.situation], ["What you did", a.action], ["What changed", a.result]], ready = parts.some(([, v]) => v), mine = s.accomplishments.filter((x) => x.role_id === a.role_id), at = mine.findIndex((x) => x.id === a.id);
  const flags = flagsOf([a], s.roles, today());
  const { updated_at: _, ...again } = a, save = (p: Partial<Accomplishment>, m: string) => run(() => api("PUT", `accomplishments/${a.id}`, { ...a, ...p }), m).catch((e: Error) => setError(e.message));
  const move = (by: number) => { const ids = mine.map((x) => x.id); ids.splice(at + by, 0, ...ids.splice(at, 1)); run(() => api("POST", "bullets/order", { ids })).catch((e: Error) => setError(e.message)); };
  return <><div style={{ display: "flex", gap: 12, clear: "both", paddingTop: 22 }}><Star a={a} big /><p style={{ fontSize: 23, lineHeight: 1.4, fontWeight: 500 }}>{a.title}</p></div>
    <YearRow list={a.by_year} />
    {role && a.starred && !a.by_year.length && <div className="when"><span id={`y-${a.id}`}>{a.happened_on ? "Year" : "Which year was this?"}</span><div className="row" role="group" aria-labelledby={`y-${a.id}`}>{roleYears(role, today()).map((y) => { const on = a.happened_on?.slice(0, 4) === String(y); return <button key={y} className="chip" aria-pressed={on} onClick={() => !on && save({ happened_on: middleOf(y, role, today()), date_is_approximate: true }, `Set to ${y}`)}>{y}</button>; })}</div></div>}
    {(ready || a.metric) && <dl>{a.metric && <div><dt>The number to lead with</dt><dd>{a.metric}</dd></div>}{parts.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd className="pre">{v}</dd></div>)}</dl>}
    {a.starred && !ready && <p style={{ marginTop: 20 }}>Expect to be asked about this one. <button className="lk" onClick={() => open({ t: "edit-accomplishment", id: a.id })}>Prepare it for an interview</button></p>}
    {praise.map((p) => <div key={p.id} style={{ marginTop: 28 }}><button onClick={() => open({ t: "praise", id: p.id })} style={{ font: "500 26px/1.25 var(--head)" }}>“{p.quote}”</button><p className="dim">{p.from_name}</p></div>)}
    {role && a.starred && <><h3>On The Timeline</h3>{flags.map((f) => <div key={f.key} className="li"><span className="pre">{f.title === reads(a) ? "Same words as your bullet" : f.title.replace(`\n${reads(a)}`, "")}<small>{f.happened_on ? f.guess ? f.happened_on.slice(0, 4) : month(f.happened_on) : "No year yet"}</small></span></div>)}{!flags.length && <p className="dim">All of its markers are hidden.</p>}
      <button className="btn q" style={{ marginTop: 12 }} onClick={() => open({ t: "edit-flags", id: a.id })}>{a.by_year.length > 1 ? "Edit markers" : "Edit marker"}</button></>}
    <Together a={a} />
    <h3>Connected To</h3>
    {role && <div className="li"><span>Role</span><button className="lk" onClick={() => open({ t: "role", id: role.id })}>{role.title}, {role.company}</button></div>}
    {a.skills.length > 0 && <div className="li"><span>Strengths</span><span className="tags" style={{ margin: 0, justifyContent: "end" }}>{a.skills.map((k) => <button key={k} className="lk" onClick={() => open({ t: "skill", id: k })}>{k}</button>)}</span></div>}
    {entry && <div className="li"><span>Journal</span>{entry.hidden_at ? <span className="dim">An entry you removed, from {long(entry.entry_date)}</span> : <button className="lk" onClick={() => open({ t: "note", id: entry.id })}>Your entry from {long(entry.entry_date)}</button>}</div>}
    {deal && <div className="li"><span>Deal</span><button className="lk" onClick={() => open({ t: "deal", id: deal.id })}>{deal.name}</button></div>}
    {loss && <div className="li"><span>Lost deal</span><button className="lk" onClick={() => open({ t: "lost", id: loss.id })}>{loss.name}</button></div>}
    {past && <div className="li"><span>Past deal</span><button className="lk" onClick={() => open({ t: "past", id: past.id })}>{past.name}</button></div>}
    {proves.map((c) => <div key={c.id} className="li"><span>Promotion</span><a className="lk" style={{ color: "inherit" }} href="#promotion">{c.criterion}</a></div>)}
    <div className="li"><span>Resume</span><button className="lk" onClick={() => save({ in_resume: !a.in_resume }, a.in_resume ? "Taken out of your built resume" : "Added to your built resume")}>{a.in_resume ? "Included. Take it out" : "Not included. Add it"}</button></div>
    <div className="li"><span>Portfolio</span><button className="lk" onClick={() => save({ in_portfolio: !a.in_portfolio }, a.in_portfolio ? "Taken out of your portfolio" : "Added to your portfolio")}>{a.in_portfolio ? "Included. Take it out" : "Not included. Add it"}</button></div>
    {a.private_text && <><h3>Private Details</h3><p className="pre">{a.private_text}</p></>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row" style={{ marginTop: 30 }}><button className="btn" onClick={() => open({ t: "edit-accomplishment", id: a.id })}>Edit</button>{at > 0 && <button className="btn q" onClick={() => move(-1)}>Move up</button>}{at < mine.length - 1 && <button className="btn q" onClick={() => move(1)}>Move down</button>}<button className="btn q" onClick={() => open({ t: "edit-praise", from: { accomplishment_id: a.id } })}>Save praise for this</button>
      <button className="btn q" onClick={() => { const linked = praise.map((p) => p.id), who = s.together.filter((x) => x.accomplishment_id === a.id).map((x) => x.person_id); run(() => api("DELETE", `accomplishments/${a.id}`), "Bullet deleted", async () => { await api("POST", "accomplishments", again); for (const p of s.praise.filter((x) => linked.includes(x.id))) await relink(p, a.id); for (const w of who) await api("PUT", `accomplishments/${a.id}/people/${w}`, { on: true }); if (proves.length) { const now = await load(); for (const c of now.criteria.filter((x) => proves.some((y) => y.id === x.id))) await api("PUT", `criteria/${c.id}`, { ...c, self_rating: c.rating ?? 1, evidence: [...c.evidence, a.id] }); } }).then(close, (e: Error) => setError(e.message)); }}>Delete</button></div></>;
}
/** Deleting a bullet unlinks its praise, so undoing the delete links it again. */
async function relink(p: Praise, story: string) {
  const s = await load(), now = s.praise.find((x) => x.id === p.id);
  if (now) await api("PUT", `praise/${p.id}`, { ...now, accomplishment_id: story });
}

function PraiseView({ p }: { p: Praise }) {
  const { s, open, run } = useApp();
  const [said, setSaid] = useState(""), [error, setError] = useState("");
  const from = s.people.filter((x) => x.name.trim().toLowerCase() === p.from_name.trim().toLowerCase()), story = s.accomplishments.find((a) => a.id === p.accomplishment_id), as = p.from_role || "a colleague";
  const ask = `You said something kind about working with me: “${p.quote}” May I quote you on my professional page? I'd list you as “${as}” with no name.`;
  const set = (permission: Permission) => run(() => api("PUT", `praise/${p.id}`, { ...p, permission })).catch((e: Error) => setError(e.message));
  return <><p style={{ font: "600 clamp(32px,5vw,46px)/1.1 var(--head)", paddingTop: 40, clear: "both" }}>“{p.quote}”</p><p style={{ marginTop: 14 }}>{from.length === 1 ? <button className="lk" onClick={() => open({ t: "person", id: from[0].id })}>{p.from_name}</button> : p.from_name}{p.from_role && <span className="dim"><br />{p.from_role}</span>}</p>
    <h3>Can You Quote Them?</h3><div className="seg">{([["not_asked", "Haven't asked"], ["asked", "Asked"], ["agreed", "They agreed"], ["declined", "They said no"]] as [Permission, string][]).map(([k, t]) => <button key={k} aria-pressed={p.permission === k} onClick={() => set(k)}>{t}</button>)}</div>
    <p style={{ marginTop: 12 }}>{p.permission === "agreed" ? "You'll be able to add this to your portfolio once it's built. It won't be added on its own." : `${ASKED[p.permission]}.`}</p>
    {(p.permission === "not_asked" || p.permission === "asked") && <><h3>A Message You Could Send</h3><p>{ask}</p><button className="btn q" style={{ marginTop: 12 }} onClick={() => navigator.clipboard.writeText(ask).then(() => setSaid("Copied."), () => setSaid("Your browser blocked copying. Select the text instead."))}>Copy message</button>{said && <span role="status" style={{ marginLeft: 12 }}>{said}</span>}</>}
    {story && <><h3>The Bullet It's About</h3><button className="lk" onClick={() => open({ t: "accomplishment", id: story.id })}>{reads(story)}</button></>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="btn" style={{ marginTop: 28, display: "block" }} onClick={() => open({ t: "edit-praise", id: p.id })}>Edit</button></>;
}
