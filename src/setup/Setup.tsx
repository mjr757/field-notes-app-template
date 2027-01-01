import { useEffect, useState } from "react";
import { PageHead } from "../shell/Head.tsx";
import { pasted } from "./paste.ts";
import { useApp } from "../app-context.ts";
import { splitYears } from "../career/years.ts";
import { YearRow } from "../career/Career.tsx";
import { api, month, plural, today } from "../data.ts";
import { readResume, sameJob, type DraftItem, type DraftRole } from "./resume.ts";

type Keyed = DraftRole & { id: string; ids: string[]; saved: boolean };
export function Setup() {
  const { s, run, setDirty } = useApp();
  const [original, setOriginal] = useState(false), [step, setStep] = useState(1), [text, setText] = useState(""), [roles, setRoles] = useState<Keyed[]>([]), [me, setMe] = useState({ name: "", education: "" }), [unused, setUnused] = useState<string[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { api("GET", "resume").then((x) => { const body = (x as { body?: string }).body ?? ""; setOriginal(!!body); setText((t) => t || body); }, () => {}); }, []);
  const to = (n: number) => { setStep(n); setError(""); scrollTo(0, 0); };
  const read = async () => {
    setError("");
    // The words come first: they're safely kept before anything tries to make sense of them.
    // A resume that's already kept is only ever replaced from the Resume page, so a shorter paste here can't wipe it.
    try { if (text.trim() && !original) { await api("PUT", "resume", { body: text }); setOriginal(true); } } catch (e) { return setError((e as Error).message); }
    const draft = readResume(text, today()), found = draft.roles;
    if (!found.length) return setError("I couldn't find any roles. Put each job's title, company and dates on one line, like “Analyst, Cedar Health, Jun 2017 to Dec 2019.”");
    setRoles(found.map((r) => {
      const id = sameJob(r, s.roles), was = s.roles.find((x) => x.id === id), had = new Set(s.accomplishments.filter((a) => a.role_id === id).map((a) => a.title.toLowerCase())), items = r.items.filter((x) => !had.has(x.text.toLowerCase()));
      return { ...r, ...(was ? { title: was.title, company: was.company, start: was.start_date, end: was.end_date } : {}), items, id: id ?? crypto.randomUUID(), ids: items.map(() => crypto.randomUUID()), saved: !!was };
    }));
    setMe({ name: s.profile?.name ? "" : draft.name, education: s.profile?.education ? "" : draft.education }); setUnused(draft.unused); setDirty(true); to(2);
  };
  const role = (i: number, p: Partial<DraftRole>) => setRoles(roles.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const item = (i: number, k: number, p: Partial<DraftItem>) => role(i, { items: roles[i].items.map((x, n) => (n === k ? { ...x, ...p } : x)) });
  const bullets = roles.flatMap((r) => r.items.map((x, k) => ({ x, k, id: r.ids[k], role_id: r.id })).filter(({ x }) => x.keep)), found = roles.reduce((n, r) => n + r.items.length, 0);
  const save = async () => {
    setBusy(true); setError("");
    try {
      await run(() => api("POST", "setup", {
        me, roles: roles.filter((r) => !r.saved).map((r) => ({ id: r.id, title: r.title, company: r.company, start_date: r.start, end_date: r.end })),
        accomplishments: bullets.map(({ x, k, id, role_id }) => ({ id, role_id, title: x.text.slice(0, 1000), position: s.accomplishments.length + k, ...(x.whole ? {} : splitYears(x.text) ?? {}) })),
      }), `Saved ${plural(bullets.length, "bullet")} to your career`);
      location.hash = "career";
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const oops = error && <p className="error" role="alert">{error}</p>;
  if (step === 1) return <><PageHead title="Start From Your Resume" lead={original ? "This is your resume from the Resume page. Read it as it is, or paste another." : "Paste it in. The Resume page keeps an exact copy, and you check what it turns into."} /><section className="pad"><div style={{ maxWidth: 860 }}>{s.roles.length > 0 && <p className="lead">You already have {plural(s.roles.length, "role")}. If a job in this resume is already there, its bullets are added to it, not duplicated.</p>}
    <label htmlFor="resume" style={{ display: "block", margin: "24px 0 8px", fontWeight: 600 }}>Your resume, as text</label><textarea id="resume" style={{ minHeight: 380, fontSize: 17 }} maxLength={60000} value={text} onChange={(e) => setText(e.target.value)} onPaste={pasted(setText)} placeholder={"Solutions Architect, Orchard Software, Mar 2023 to Present\n- Cut trial time from 6 weeks to 9 days\n- Trained 5 new architects"} />
    <p className="dim" style={{ marginTop: 12 }}>Leave out customer names. Describe them instead, such as “a large US bank.”</p>{oops}<button className="btn" style={{ marginTop: 20 }} onClick={read}>Read it</button></div></section></>;
  return <><PageHead title="Check Your Resume" lead={`${plural(roles.length, "role")}, ${plural(found, "bullet")}. Untick anything you don't want. You can star highlights later.`} /><section className="pad"><div style={{ maxWidth: 1000 }}>
    {me.name && <label className="field" style={{ maxWidth: 520 }}><span>Your name</span><input className="txt" maxLength={100} value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} /></label>}{me.education && <label className="field" style={{ maxWidth: 520 }}><span>Education</span><textarea className="txt" rows={3} maxLength={500} value={me.education} onChange={(e) => setMe({ ...me, education: e.target.value })} /></label>}
    {roles.map((r, i) => <fieldset key={r.id} style={{ border: 0, padding: 0, margin: "36px 0 0" }}><legend className="dim" style={{ marginBottom: 8 }}>{month(r.start)} to {r.end ? month(r.end) : "now"}</legend>{r.saved ? <div className="row"><h3>{r.title}, {r.company}</h3><span className="dim">Already in your record. New bullets are added to it.</span></div> : <div className="row"><input className="txt" style={{ flex: "1 1 240px" }} aria-label="Job title" maxLength={200} value={r.title} onChange={(e) => role(i, { title: e.target.value })} /><input className="txt" style={{ flex: "1 1 240px" }} aria-label="Company" maxLength={200} value={r.company} onChange={(e) => role(i, { company: e.target.value })} /><button className="lk" onClick={() => setRoles(roles.filter((_, k) => k !== i))}>Leave out</button></div>}
      {!r.items.length && <p className={r.saved ? "dim" : "error"} style={{ marginTop: 8 }}>{r.saved ? "Nothing new for this job." : "I found no bullets for this job. Go back and check that they're under it."}</p>}
      {r.items.map((x, k) => { const years = splitYears(x.text); return <div key={r.ids[k]} style={{ borderBottom: "1px solid var(--line)" }}><button className="opt" style={{ border: 0 }} aria-pressed={x.keep} onClick={() => item(i, k, { keep: !x.keep })}><i /><span>{x.text}</span></button>
        {years && x.keep && <div style={{ padding: "0 0 14px 33px" }}>{!x.whole && <YearRow list={years.by_year} />}<button className="lk" style={{ marginTop: 10, minHeight: 32 }} onClick={() => item(i, k, { whole: !x.whole })}>{x.whole ? `Show results by year (${years.by_year.map((y) => y.year).join(", ")})` : "Keep it as one line instead"}</button></div>}</div>; })}</fieldset>)}
    {unused.length > 0 && <details style={{ marginTop: 32 }} open={bullets.length === 0}><summary>{plural(unused.length, "line")} I didn't use</summary><p className="dim">If something important is here, go back and put it under the right job, starting with a dash.</p><ul style={{ paddingLeft: 20 }}>{unused.map((l, i) => <li key={i}>{l}</li>)}</ul></details>}
    {oops}<div className="row" style={{ marginTop: 32 }}><button className="btn" onClick={() => (!roles.length ? setError("Keep at least one role.") : !bullets.length && roles.every((r) => r.saved) ? setError("There's nothing new to save.") : roles.some((r) => !r.title.trim() || !r.company.trim()) ? setError("Every role needs a title and a company.") : save())} disabled={busy}>{busy ? "Saving…" : "Save to my career"}</button><button className="btn q" onClick={() => to(1)}>Back</button></div></div></section></>;
}
