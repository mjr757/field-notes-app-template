import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Timeline } from "../career/Timeline.tsx";
import { flagsOf } from "../career/flags.ts";
import { Field } from "../career/Forms.tsx";
import { reads } from "../career/years.ts";
import { api, today, type Criterion } from "../data.ts";
import { numbers, spell, usd } from "../deals/logic.ts";
import { PageHead } from "../shell/Head.tsx";

const RATE = ["Gap", "Getting there", "Strong"];
const COMMON = [["Leads complex work alone", "What did you do that nobody else could?"], ["Makes the team better", "Would they have got there without you?"], ["Owns something bigger than a territory", "Who uses it when you aren't in the room?"], ["Delivers the number", "What would you do differently on the ones you lost?"], ["Shapes the product", "What shipped because of you?"]];

export function Promotion() {
  const { s, open, run } = useApp();
  const [error, setError] = useState(""), next = s.profile?.next_role, list = s.criteria, strong = list.filter((c) => c.rating === 3), gaps = list.filter((c) => c.rating !== 3);
  const act = (f: () => Promise<unknown>, m?: string) => { setError(""); run(f, m).catch((e: Error) => setError(e.message)); };
  const year = Number(today().slice(0, 4)), n = numbers(s.deals, year, "Year", s.targets.find((t) => t.year === year)?.target ?? null, today(), s.past), lit = new Set(list.flatMap((c) => c.evidence));
  const add = <button className="btn" onClick={() => open({ t: "edit-criterion" })}>Add a criterion</button>;
  if (!list.length) return <><PageHead title="Promotion" lead="List what the next role takes, attach your bullets, and see what's still missing." help="promotion" more={<button className="btn q" onClick={() => act(() => api("POST", "criteria", { criteria: COMMON.map(([criterion, question], i) => ({ id: crypto.randomUUID(), criterion, question, sort: i, self_rating: 1, uses_deals: i === 3 })) }), "Added. Change them to match your company")}>Start with five common ones</button>} main={add} />{error && <section className="pad"><p className="error" role="alert">{error}</p></section>}</>;
  const count = strong.length === list.length ? "Ready to make the case: every criterion has strong evidence." : `${spell(strong.length)} of ${spell(list.length).toLowerCase()} criteria ${strong.length === 1 ? "is" : "are"} strong${next ? ` for ${next}` : ""}.`;
  return <><PageHead title="Promotion" lead={count} help="promotion" main={add} /><div className="tlw">
      {s.roles.length > 0 ? <Timeline roles={s.roles} flags={flagsOf(s.accomplishments.filter((a) => a.starred || lit.has(a.id)), s.roles, today())} lit={lit} next={next} onFlag={(id) => open({ t: "accomplishment", id })} onNext={() => open({ t: "profile" })} /> : null}</div>
    <section className="pad page"><div className="in"><h2>Your Evidence, One Criterion At A Time</h2><p className="lead dim">{gaps.length > 0 && `Still needs work: ${gaps.map((c) => c.criterion.toLowerCase()).join(", ")}. `}Only you can change a rating, and nobody else sees this page.</p>{error && <p className="error" role="alert">{error}</p>}
      <div style={{ marginTop: 26 }}>{list.map((c) => <div key={c.id} className="crit"><div><h3>{c.criterion}</h3>{c.question && <p className="dim" style={{ marginTop: 8 }}>Expect to be asked: {c.question}</p>}<button className="lk" style={{ marginTop: 10, minHeight: 32 }} onClick={() => open({ t: "edit-criterion", id: c.id })}>Edit and add evidence</button></div>
        <div>{c.evidence.map((id) => s.accomplishments.find((a) => a.id === id)).filter((a) => !!a).map((a) => <button key={a.id} className="lk ev" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a)}</button>)}
          {c.uses_deals && <a className="lk ev" style={{ color: "inherit" }} href="#dashboard">{s.deals.length || n.total ? `${usd(n.total)} closed${n.goal ? ` of ${usd(n.goal)}` : ""} in ${year}${n.closed.length ? `, ${n.won.length} of ${n.closed.length} won` : ""}` : "Add deals to show your numbers"}</a>}{!c.evidence.length && !c.uses_deals && <p>No evidence yet.</p>}{c.gap && <p><b>Still missing:</b> {c.gap}</p>}</div>
        <div className="seg" role="group" aria-label={`Your rating for ${c.criterion}`}>{RATE.map((r, i) => <button key={r} aria-pressed={(c.rating ?? 1) === i + 1} onClick={() => act(() => api("PUT", `criteria/${c.id}`, { ...c, self_rating: i + 1 }))}>{r}</button>)}</div></div>)}</div></div></section></>;
}

export function CriterionForm({ c }: { c?: Criterion }) {
  const { s, run, close, setDirty } = useApp();
  const [v, setV] = useState({ criterion: c?.criterion ?? "", question: c?.question ?? "", gap: c?.gap ?? "", uses_deals: c?.uses_deals ?? false, evidence: c?.evidence ?? [] }), [error, setError] = useState(""), [id] = useState(c?.id ?? crypto.randomUUID());
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); };
  const save = async () => {
    if (c) return api("PUT", `criteria/${id}`, { ...v, sort: c.sort, self_rating: c.rating ?? 1, updated_at: c.updated_at });
    await api("POST", "criteria", { criteria: [{ id, ...v, sort: s.criteria.length, self_rating: 1 }] });
  };
  return <form onSubmit={(e) => { e.preventDefault(); run(save, "Saved").then(close, (x: Error) => setError(x.message)); }}><h2>{c ? "Edit Criterion" : "Add A Criterion"}</h2>
    <Field label="What they look for"><input className="txt" required maxLength={200} value={v.criterion} onChange={(e) => set({ criterion: e.target.value })} /></Field>
    <Field label="The question they'll ask you"><input className="txt" maxLength={300} value={v.question} onChange={(e) => set({ question: e.target.value })} /></Field>
    <Field label="What's still missing?" hint="And what you'll do about it."><textarea className="txt" rows={3} maxLength={1000} value={v.gap} onChange={(e) => set({ gap: e.target.value })} /></Field>
    <label className="check"><input type="checkbox" checked={v.uses_deals} onChange={(e) => set({ uses_deals: e.target.checked })} />Include my deal results as evidence</label>
    {c ? <><h3>Bullets That Prove It</h3>{s.accomplishments.map((a) => <label key={a.id} className="check"><input type="checkbox" checked={v.evidence.includes(a.id)} onChange={(e) => set({ evidence: e.target.checked ? [...v.evidence, a.id] : v.evidence.filter((x) => x !== a.id) })} />{reads(a)}</label>)}{!s.accomplishments.length && <p className="dim">Add bullets in Career first.</p>}</> : <p className="dim" style={{ marginTop: 10 }}>Save it first, then attach your bullets.</p>}
    {error && <p className="error" role="alert">{error}</p>}<div className="row" style={{ marginTop: 22 }}><button className="btn">Save</button>{c && <button type="button" className="btn q" onClick={() => { if (confirm(`Delete “${c.criterion}”? Your bullets stay.`)) run(() => api("DELETE", `criteria/${c.id}`), "Criterion deleted").then(close, (x: Error) => setError(x.message)); }}>Delete</button>}</div></form>;
}
