import { Timeline } from "../career/Timeline.tsx";
import { yearOf } from "../data.ts";
import type { Project } from "./projects.ts";

/** What a stranger may see of the owner's timeline. */
export interface Career { on: string; tagline: string; roles: { company: string; title: string; start_date: string; end_date: string | null }[]; flags: { role: number; month: string | null }[] }

const Why = ({ p }: { p: Project }) => <><div><b>{p.heads?.[0] ?? "The problem"}</b>{p.problem}</div><div><b>{p.heads?.[1] ?? "What makes it work"}</b>{p.works}</div></>;

function Line({ c, name }: { c: Career; name: string }) {
  const latest = c.roles.reduce((best, r, i) => (r.start_date > c.roles[best].start_date ? i : best), 0);
  return <><div className="shot" role="img" aria-label={`${name}'s career, drawn as a timeline with a marker at each highlight.`}>{c.tagline && <p>{c.tagline}</p>}<Timeline now={yearOf(c.on)} selected={`${latest}`} roles={c.roles.map((r, i) => ({ ...r, id: `${i}` }))} flags={c.flags.map((f, i) => ({ id: `${i}`, key: `${i}`, role_id: `${f.role}`, title: "", happened_on: f.month && `${f.month}-15` }))} /></div><p className="dim note">My own career, drawn by the app.{c.flags.length > 0 && " Each dot marks a highlight."}</p></>;
}

/** Each project gets a section. Field Notes is shown with the career timeline. */
export function Projects({ list, career, name }: { list: Project[]; career?: Career; name: string }) {
  return <>
    <section className="b alt own"><h2>What I build on my own time</h2><p className="dim">{list.length > 1 ? "Working products I use myself. Each one started with a problem I had." : "A working product I use myself. It started with a problem I had."}</p></section>
    {list.map((p) => <section key={p.key} className="proj alt"><div className="top"><h3>{p.title}</h3><p className="line">{p.line}</p></div>{p.key === "field-notes" && career ? <Line c={career} name={name} /> : <div className="gap" />}<div className="why three"><Why p={p} /><div className="dim">{p.who}</div></div></section>)}
  </>;
}
