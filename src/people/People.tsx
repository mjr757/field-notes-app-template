import { useMemo, useState } from "react";
import { useApp } from "../app-context.ts";
import { api, plural, type Person } from "../data.ts";
import { PersonDeals, soldAt } from "../deals/crew.tsx";
import { PageHead } from "../shell/Head.tsx";
import { CompanyField, TitleField } from "./forms.tsx";
import { companies, entriesFor, key, placesOf, placeYears } from "./logic.ts";
import { linkedTo } from "./Views.tsx";

export function People() {
  const { s, open } = useApp();
  const entries = useMemo(() => entriesFor(s.notes, s.people), [s.notes, s.people]), all = useMemo(() => companies(s).filter((c) => c.people.length).reverse(), [s.roles, s.places, s.people]);
  const [only, setOnly] = useState<string>(), shown = all.filter((c) => c.key === only).length ? all.filter((c) => c.key === only) : all;
  const placed = new Set(s.places.map((x) => x.person_id)), waiting = s.people.filter((p) => !placed.has(p.id) && !p.left_off), off = s.people.filter((p) => !placed.has(p.id) && p.left_off);
  const did = (id: string) => s.together.filter((x) => x.person_id === id).length;
  const lead = !placed.size ? (waiting.length ? `${plural(waiting.length, "person", "people")} so far, all from your journal.` : "Everyone you've worked with, at every company.")
    : `${plural(placed.size, "person", "people")} across ${plural(all.length, "company", "companies")}. Newest company first.`;
  return <><PageHead title="People" lead={lead} help="people" main={<button className="btn" onClick={() => open({ t: "edit-person" })}>Add a person</button>} />
    <section className="pad"><div className="in">
      {all.length > 1 && <div className="seg" role="group" aria-label="Show" style={{ marginBottom: 22 }}><button aria-pressed={shown === all} onClick={() => setOnly(undefined)}>Everyone {placed.size}</button>{all.map((c) => <button key={c.key} aria-pressed={shown !== all && c.key === only} onClick={() => setOnly(c.key)}>{c.name} {c.people.length}</button>)}</div>}
      <div className="box"><div className="page roll">
        {waiting.length > 0 && shown === all && <section><h2>No Company Yet</h2><p style={{ margin: "8px 0 18px", maxWidth: "60ch" }}>You added these people in Journal. Choose a company and they move to its section. Job title starts with what you typed there, so change any that aren't titles.</p>{waiting.map((p) => <Waiting key={p.id} p={p} />)}</section>}
        {shown.map((c) => { const sold = soldAt(s, c.name); return <section key={c.key}><div className="rh"><h2>{c.name}</h2><span className="dim">{[c.years, plural(c.people.length, "person", "people")].filter(Boolean).join(", ")}</span></div>
          <table className={sold ? "ppl" : undefined}><thead><tr><th scope="col">Name</th><th scope="col">Job title</th>{sold && <th scope="col" className="dl">Deals</th>}<th scope="col" className="c3">Years</th><th scope="col" className="c3">Linked to</th></tr></thead><tbody>
            {c.people.map(({ p, at }) => { const also = placesOf(s, p.id).filter((x) => key(x.company) !== c.key).map((x) => x.company); return <tr key={p.id}><th scope="row"><button className="lk" onClick={() => open({ t: "person", id: p.id })}>{p.name}</button>{also.length > 0 && <small>Also at {new Intl.ListFormat("en").format(also)}</small>}</th><td>{at.title || <span className="dim">Not added</span>}</td>{sold && <td className="dl"><PersonDeals p={p} /></td>}<td className="c3">{placeYears(at) || <span className="dim">Not added</span>}</td><td className="c3">{linkedTo(entries.get(p.id)?.length ?? 0, did(p.id))}</td></tr>; })}
          </tbody></table></section>; })}
        {!s.people.length && <section><h2>No One Here Yet</h2><p style={{ margin: "8px 0 18px" }}>Add the people you've worked with. All you need is a name, a company and a job title.</p><button className="btn" onClick={() => open({ t: "edit-person" })}>Add a person</button></section>}
        {off.length > 0 && shown === all && <details><summary>{plural(off.length, "person", "people")} left off this page</summary><div className="row" style={{ gap: "0 20px" }}>{off.map((p) => <button key={p.id} className="lk" style={{ minHeight: 44 }} onClick={() => open({ t: "person", id: p.id })}>{p.name}</button>)}</div></details>}
      </div></div></div></section></>;
}

const OFF = "\toff";
function Waiting({ p }: { p: Person }) {
  const { open, run } = useApp();
  const [company, setCompany] = useState(""), [title, setTitle] = useState(p.relationship ?? ""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const save = () => { const left_off = company === OFF; setBusy(true); setError(""); run(() => api("PUT", `people/${p.id}`, { ...p, left_off, relationship: left_off ? title : p.relationship, places: left_off ? [] : [{ company, title }] }), left_off ? "Left off this page. They're still in Journal" : "Saved").catch((e: Error) => { setError(e.message); setBusy(false); }); };
  return <form className="wait" onSubmit={(e) => { e.preventDefault(); save(); }}><button type="button" className="lk" onClick={() => open({ t: "person", id: p.id })}>{p.name}</button><div><CompanyField value={company} none="Choose a company" onChange={setCompany} extra={{ value: OFF, label: "Leave off this page" }} /></div><TitleField value={title} onChange={setTitle} /><button className="btn" disabled={busy || !company.trim()}>{busy ? "Saving…" : "Save"}</button>{error && <p className="error" role="alert">{error}</p>}</form>;
}
