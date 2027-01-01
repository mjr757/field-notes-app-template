import { useState } from "react";
import { useApp } from "../app-context.ts";
import { api, span, today, type Accomplishment, type Permission, type YearResult } from "../data.ts";
import { PageHead } from "../shell/Head.tsx";
import { Timeline } from "./Timeline.tsx";
import { flagsOf } from "./flags.ts";
import { reads } from "./years.ts";

export const ASKED: Record<Permission, string> = { not_asked: "Private. You haven't asked", asked: "Asked. Waiting to hear", agreed: "Agreed to be quoted", declined: "Said no, so it stays private" };
const QUESTIONS: Record<string, string> = {
  "proving value": "How do you handle a skeptical buyer?", "finance fluency": "How do you get budget approved?", "technical depth": "How hands-on are you?",
  "executive conversations": "Tell me about a deal you turned around.", coaching: "Have you developed anyone?", "building programs": "What have you built that outlasted you?",
};
export const question = (skill: string) => QUESTIONS[skill.toLowerCase()] ?? `Tell me about a time you showed ${/^[A-Z][a-z]/.test(skill) ? skill[0].toLowerCase() + skill.slice(1) : skill}.`;
/** The star that turns a bullet into a highlight, and puts its marker on the timeline. */
export function Star({ a, big }: { a: Accomplishment; big?: boolean }) {
  const { run } = useApp();
  const [error, setError] = useState("");
  const flip = () => run(() => api("PUT", `accomplishments/${a.id}`, { ...a, starred: !a.starred }), a.starred ? "Star removed" : "Starred. It's on your timeline now").catch((e: Error) => setError(e.message));
  return <button className={`star ${big ? "big" : ""}`} aria-pressed={a.starred} aria-label={`${a.starred ? "Remove star from" : "Star"}: ${reads(a)}`} title={error || undefined} onClick={flip}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.800l2.900 5.900 6.500.900-4.700 4.600 1.100 6.500-5.800-3.100-5.800 3.100 1.100-6.500L2.600 9.600l6.500-.900z" /></svg></button>;
}
export const YearRow = ({ list }: { list: YearResult[] }) => list.length ? <div className="yrs">{list.map((y, i) => <div key={i}><b>{y.year}</b><strong>{y.value}</strong>{y.note}</div>)}</div> : null;

export function Career() {
  const { s, open, roleId, setRoleId } = useApp();
  const roles = s.roles, at = Math.max(0, roles.findIndex((r) => r.id === roleId)), role = roles[at];
  if (!role) return <PageHead title="Career" lead="Start from your resume, or add your current job and build from there." help="career" more={<button className="btn q" onClick={() => open({ t: "edit-role" })}>Add a role</button>} main={<a className="btn" href="#setup">Start from your resume</a>} />;
  const mine = s.accomplishments.filter((a) => a.role_id === role.id), stars = s.accomplishments.filter((a) => a.starred), show = (id: string) => open({ t: "accomplishment", id }), flags = flagsOf(stars, roles, today());
  // Brings the role's bullets into view, and only moves the page when they'd be out of sight.
  const pick = (id: string) => { setRoleId(id); requestAnimationFrame(() => document.querySelector("#role h2")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" })); };
  return <div className="career">
    <PageHead title={s.profile?.name || "Career"} lead={s.profile?.tagline || `${roles.at(-1)!.title} to ${roles[0].title}.`} help="career" more={<button className="btn q" onClick={() => open({ t: "profile" })}>Edit profile</button>} main={<button className="btn" onClick={() => open({ t: "edit-role" })}>Add a role</button>} />
    <div className="tlw"><Timeline roles={roles} flags={flags} selected={role.id} next={s.profile?.next_role} onRole={pick} onFlag={show} onNext={() => open({ t: "profile" })} /></div>
    <section className="pad role split" id="role" key={role.id}>
      <div className="stick"><p className="meta">{role.company}, {span(role)}</p><h2>{role.title}</h2>
        {role.summary && <p className="lead pre">{role.summary}</p>}{role.scope && <p className="lead pre">{role.scope}</p>}{role.grew && <p className="grew pre">{role.grew}</p>}
        <div className="row"><button className="btn" onClick={() => open({ t: "edit-accomplishment", from: { role_id: role.id } })}>Add a bullet</button><button className="btn q" onClick={() => open({ t: "edit-role", id: role.id })}>Edit role</button></div></div>
      <div>{mine.length ? <ul className="bullets">{mine.map((a) => <li key={a.id}><Star a={a} /><div><button className="bt" onClick={() => show(a.id)}>{reads(a)}</button><YearRow list={a.by_year} /></div></li>)}</ul> : <p className="lead" style={{ margin: 0 }}>No bullets here yet. Add one, or <a className="lk" style={{ color: "inherit" }} href="#setup">bring them in from your resume</a>.</p>}
        {mine.length > 0 && !stars.length && <p className="dim" style={{ marginTop: 16 }}>Star the few that matter most. Each one gets a marker on the timeline.</p>}
        {flags.some((f) => !f.happened_on) && <p className="dim" style={{ marginTop: 16 }}>A hollow marker doesn't have a year yet. Pick it to choose one.</p>}</div>
    </section>
    {stars.length > 0 && <section className="pad page"><div><h2>Your Highlights</h2><p className="lead dim">The bullets you starred, across every role.</p><div className="hls">{stars.map((a) => <button key={a.id} className="hl" onClick={() => show(a.id)}><span className="dim">{roles.find((r) => r.id === a.role_id)?.company}</span><span><b>{reads(a)}</b>{a.by_year.length > 0 && <em>{a.by_year.map((y) => `${y.value} in ${y.year}`).join(", ")}</em>}</span></button>)}</div></div></section>}
    <section className="pad"><div><div className="row"><h2>What People Say</h2><button className="btn q sp" onClick={() => open({ t: "edit-praise" })}>Save praise</button></div>
      {s.praise.length ? <div className="quotes">{s.praise.map((k) => <button key={k.id} onClick={() => open({ t: "praise", id: k.id })}><q>{k.quote}</q><p className="dim">{k.from_name}<br />{ASKED[k.permission]}</p></button>)}</div> : <p className="lead dim">When someone says something good about your work, save it while you remember the words.</p>}</div></section>
  </div>;
}
