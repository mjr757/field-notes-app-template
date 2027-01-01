import { useEffect, useRef, useState } from "react";
import { useApp } from "../app-context.ts";
import { api, month, plural, short, skillsOf, type Accomplishment } from "../data.ts";
import { AudiencePicker } from "../portfolio/Portfolio.tsx";
import { ordered } from "../portfolio/build.ts";
import { pasted } from "../setup/paste.ts";
import { PageHead } from "../shell/Head.tsx";

type Kept = { body: string; saved_at: string | null };
export function Resume() {
  const { s } = useApp();
  const [kept, setKept] = useState<Kept>(), [view, setView] = useState<"original" | "built">(), [failed, setFailed] = useState("");
  const get = () => api("GET", "resume").then((k) => setKept(k as unknown as Kept), (e: Error) => setFailed(e.message));
  useEffect(() => { get(); }, []);
  if (!kept) return <><PageHead title="Resume" lead="Opening your resume…" help="resume" /><section className="pad"><p className={failed ? "error" : "dim"}>{failed}</p></section></>;
  // Until the built version has something in it, the owner's own resume is the useful one.
  const now = view ?? (s.accomplishments.some((a) => a.in_resume) ? "built" : "original");
  const tabs = <div className="seg"><button aria-pressed={now === "original"} onClick={() => setView("original")}>Your original</button><button aria-pressed={now === "built"} onClick={() => setView("built")}>Built from Career</button></div>;
  return now === "original" ? <Original kept={kept} reload={get} tabs={tabs} /> : <Built tabs={tabs} />;
}

function Original({ kept, reload, tabs }: { kept: Kept; reload: () => Promise<void>; tabs: React.ReactNode }) {
  const { s, run, setDirty } = useApp();
  const [text, setText] = useState(kept.body), [edit, setEdit] = useState(!kept.body), [error, setError] = useState(""), [said, setSaid] = useState("");
  const save = () => { setError(""); run(() => api("PUT", "resume", { body: text }), "Resume saved, exactly as written").then(async () => { await reload(); setEdit(false); }, (e: Error) => setError(e.message)); };
  return <><PageHead title="Resume" lead={edit ? "Paste it here. It's kept word for word." : `Exactly as you pasted it${kept.saved_at ? ` on ${short(kept.saved_at.slice(0, 10))}` : ""}.`} help="resume" more={!edit && <><button className="btn q" onClick={() => setEdit(true)}>Edit or replace</button><button className="btn q" onClick={() => navigator.clipboard.writeText(kept.body).then(() => setSaid("Copied."), () => setSaid("Your browser blocked copying."))}>Copy as text</button></>} main={!edit && <button className="btn" onClick={() => print()}>Save as PDF</button>} views={tabs} />
    <section className="pad"><div className="in">{said && <p role="status" className="noprint" style={{ marginBottom: 16 }}>{said}</p>}
    {!edit && !s.accomplishments.length && <p className="lead" style={{ margin: "0 0 24px" }}>Next, <a className="lk" style={{ color: "inherit" }} href="#setup">bring its bullets into Career</a>. That fills in your roles and the built version of this page.</p>}
    {edit ? <div style={{ maxWidth: 860 }}><textarea aria-label="Your resume" style={{ minHeight: 460, fontSize: 16.5 }} maxLength={60000} value={text} onPaste={pasted((t) => { setDirty(true); setText(t); })} onChange={(e) => { setDirty(true); setText(e.target.value); }} />{error && <p className="error" role="alert">{error}</p>}<div className="row" style={{ marginTop: 16 }}><button className="btn" disabled={!text.trim()} onClick={save}>Save my resume</button>{kept.body && <button className="btn q" onClick={() => { setText(kept.body); setDirty(false); setEdit(false); }}>Cancel</button>}</div></div> : <article className="orig">{kept.body}</article>}</div></section></>;
}

function Built({ tabs }: { tabs: React.ReactNode }) {
  const { s, open, run } = useApp();
  const [aud, setAud] = useState(s.audiences[0]?.id), [said, setSaid] = useState(""), [error, setError] = useState(""), sheet = useRef<HTMLElement>(null);
  const audience = s.audiences.find((a) => a.id === aud) ?? s.audiences[0], p = s.profile, all = skillsOf(s.accomplishments).map(([k]) => k), want = audience?.strengths ?? [];
  const strengths = [...want.filter((k) => all.some((x) => x.toLowerCase() === k.toLowerCase())), ...all.filter((k) => !want.some((x) => x.toLowerCase() === k.toLowerCase()))].slice(0, 10), contact = [p?.location, p?.email, p?.linkedin].filter(Boolean);
  const toggle = (a: Accomplishment) => { setError(""); run(() => api("PUT", `accomplishments/${a.id}`, { ...a, in_resume: !a.in_resume })).catch((e: Error) => setError(e.message)); };
  if (!s.roles.length) return <PageHead title="Resume" lead="Built from your roles and bullets. Add those in Career, and this page fills in." help="resume" main={<a className="btn" href="#setup">Start from your resume</a>} views={tabs} />;
  return <><PageHead title="Resume" lead="Your bullets, exactly as they read in Career. Change one there and it changes here." help="resume" more={<button className="btn q" onClick={() => navigator.clipboard.writeText(sheet.current!.innerText).then(() => setSaid("Copied."), () => setSaid("Your browser blocked copying."))}>Copy as text</button>} main={<button className="btn" onClick={() => print()}>Save as PDF</button>} views={tabs} />
    <section className="pad"><div className="in">{said && <p role="status" className="noprint" style={{ marginBottom: 16 }}>{said}</p>}{!s.accomplishments.length && <p className="lead noprint" style={{ margin: "0 0 24px" }}>Your {plural(s.roles.length, "job is", "jobs are")} here, but there are no bullets under them yet. <a className="lk" style={{ color: "inherit" }} href="#setup">Bring them in from your resume</a>.</p>}
    <div className="rz"><div className="noprint"><AudiencePicker id={audience?.id} set={setAud} /><h3 style={{ marginTop: 26 }}>Bullets</h3>{s.accomplishments.map((a) => <button key={a.id} className="opt" aria-pressed={a.in_resume} onClick={() => toggle(a)}><i /><span>{a.title}</span></button>)}{error && <p className="error" role="alert">{error}</p>}<button className="lk" style={{ marginTop: 16 }} onClick={() => open({ t: "profile" })}>Edit contact details and education</button></div>
      <article className="sheet" ref={sheet}><h1>{p?.name || "Your name"}</h1><p>{contact.length ? contact.join(" | ") : "City, email and LinkedIn go here."}</p>{(audience?.pitch || p?.tagline) && <p style={{ fontSize: 19, marginTop: 14 }}>{audience?.pitch || p?.tagline}</p>}
        <h2>Experience</h2>{s.roles.map((r) => { const list = ordered(s.accomplishments.filter((a) => a.role_id === r.id && a.in_resume), audience); return <div key={r.id} className="rjob"><h3>{r.title}, {r.company}</h3><p>{month(r.start_date)} to {r.end_date ? month(r.end_date) : "now"}</p>{r.summary && <p>{r.summary}</p>}<ul>{list.map((a) => <li key={a.id}>{a.title}</li>)}</ul></div>; })}
        {strengths.length > 0 && <><h2>Strengths</h2><p>{strengths.join(", ")}</p></>}{p?.education && <><h2>Education</h2><p className="pre">{p.education}</p></>}</article></div></div></section></>;
}
