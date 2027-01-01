import { useEffect, useState } from "react";
import { useApp } from "../app-context.ts";
import { api, short, today, type ShareLink } from "../data.ts";
import { reads } from "../career/years.ts";
import { PageHead } from "../shell/Head.tsx";
import { MOST, snapshot } from "./build.ts";
import { unsorted } from "./customers.ts";
import { PortfolioPage } from "./Page.tsx";
import { KEYS, PROJECTS, type ProjectKey } from "./projects.ts";
import { usePdf } from "./pdf.ts";
import "./portfolio.css";

export function AudiencePicker({ id, set }: { id: string | undefined; set: (id: string) => void }) {
  const { s, open } = useApp();
  return <><h3>Who Is It For?</h3>{s.audiences.map((a) => <div key={a.id} className="row" style={{ flexWrap: "nowrap", gap: 4 }}><button className="pick1" aria-pressed={a.id === id} onClick={() => set(a.id)}><i />{a.name}</button><button className="lk" style={{ flex: "none", fontSize: 15 }} aria-label={`Edit ${a.name}`} onClick={() => open({ t: "edit-audience", id: a.id })}>{a.pitch ? "Edit" : "Add a pitch"}</button></div>)}</>;
}

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** When a link was opened or saved. A save can mean the page was passed on, so it stands out. */
function Visits({ l, when }: { l: ShareLink; when: (t: string) => string }) {
  const of = (k: "open" | "download") => l.events.filter((e) => e.kind === k), opens = of("open"), saves = of("download");
  if (!l.events.length) return <small>Not opened yet</small>;
  return <details className="vis"><summary>{[opens.length > 0 && `Opened ${times(opens.length)}`, saves.length > 0 && <b key="s">Saved as PDF {times(saves.length)}</b>].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</summary><ul>{l.events.slice(0, 50).map((e, i) => <li key={i}>{e.kind === "open" ? "Opened" : "Saved as PDF"}, {when(e.at)}</li>)}</ul></details>;
}

export function Portfolio() {
  const { s, open, run } = useApp();
  const [aud, setAud] = useState(s.audiences[0]?.id), [opt, setOpt] = useState({ years: true, deals: false, quotes: !s.profile?.portfolio, results: true, values: true, work: false, customers: false }), [own, setOwn] = useState(KEYS as ProjectKey[]), [full, setFull] = useState(false), [error, setError] = useState("");
  const [sharing, setSharing] = useState<boolean>(), [form, setForm] = useState({ open: false, days: 30, read: false }), [made, setMade] = useState<{ url: string; copied: string }>();
  const audience = s.audiences.find((a) => a.id === aud) ?? s.audiences[0], brief = Boolean(s.profile?.portfolio), page = snapshot(s, audience, { ...opt, projects: own }, today()), agreed = s.praise.filter((p) => p.permission === "agreed").length, missing = unsorted(s).length;
  const pdf = usePdf(page, () => { setFull(true); setTimeout(() => print(), 400); });
  useEffect(() => { api("GET", "config").then((c) => setSharing((c as { sharing?: boolean }).sharing === true), () => setSharing(false)); }, []);
  useEffect(() => { document.body.classList.toggle("full", full); if (full) scrollTo(0, 0); const key = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); }; addEventListener("keydown", key); return () => { document.body.classList.remove("full"); removeEventListener("keydown", key); }; }, [full]);
  const toggle = (id: string, on: boolean) => { const a = s.accomplishments.find((x) => x.id === id)!; setError(""); run(() => api("PUT", `accomplishments/${id}`, { ...a, in_portfolio: on })).catch((e: Error) => setError(e.message)); };
  const Check = ({ k, label }: { k: keyof typeof opt; label: string }) => <button className="opt" aria-pressed={opt[k]} onClick={() => setOpt({ ...opt, [k]: !opt[k] })}><i /><span>{label}</span></button>;
  const create = async () => {
    setError("");
    try { let url = ""; await run(async () => { url = ((await api("POST", "links", { audience: audience?.name ?? "Anyone", days: form.days, snapshot: page })) as { url?: string }).url ?? ""; }, "Link created"); setMade({ url, copied: "" }); setForm({ open: false, days: 30, read: false }); } catch (e) { setError((e as Error).message); }
  };
  const groups = s.roles.map((role) => ({ role, list: s.accomplishments.filter((a) => a.role_id === role.id) })).filter((g) => g.list.length), picked = s.accomplishments.filter((a) => a.in_portfolio).length;
  const live = s.links.filter((l) => l.expires_at > new Date().toISOString()), when = (t: string) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return <><PageHead title="Portfolio" lead="A page about your work. You see exactly what they'd see." help="portfolio" more={<button className="btn q" onClick={() => setFull(true)}>Full screen</button>} main={<button className="btn" disabled={pdf.busy} onClick={pdf.save}>{pdf.busy ? "Making the PDF" : pdf.ready ? "Open the PDF" : "Save as PDF"}</button>} />
  <div className="pfw"><div className="ctl">
    {(pdf.ready || pdf.error) && <p className={pdf.error ? "error" : undefined} style={{ margin: "0 0 18px" }} role={pdf.error ? "alert" : "status"}>{pdf.error || "Your PDF is ready. Tap Open the PDF to save it or send it."}</p>}
    <AudiencePicker id={audience?.id} set={setAud} />
    {brief && <><h3>What's On It?</h3><Check k="results" label="Results and deals by size" /><Check k="customers" label="Customer list" /><Check k="values" label="Core values" /><Check k="work" label="Selected work" />{agreed > 0 && <Check k="quotes" label={agreed === 1 ? "One quote, without a name" : `${agreed} quotes, without names`} />}<button className="lk" style={{ marginTop: 14 }} onClick={() => open({ t: "words" })}>Edit the words</button><br /><button className="lk" style={{ marginTop: 8 }} onClick={() => open({ t: "customer-details" })}>Customer details</button>{opt.customers && missing > 0 && <p role="status" style={{ marginTop: 8 }}>{missing} {missing === 1 ? "customer has" : "customers have"} no industry yet, so the page counts them under Other industries.</p>}</>}
    {(!brief || opt.work) && <><h3>Which Work?</h3>{groups.map(({ role, list }, i) => <details key={role.id} className="from" open={i === 0}><summary><span>{role.title}, {role.company}</span><small>{list.filter((a) => a.in_portfolio).length} of {list.length}</small></summary>{list.map((a) => <button key={a.id} className="opt" aria-pressed={a.in_portfolio} onClick={() => toggle(a.id, !a.in_portfolio)}><i /><span>{reads(a)}</span></button>)}</details>)}{!groups.length && <p className="dim">Add bullets in <a className="lk" style={{ color: "inherit" }} href="#career">Career</a>, and they show up here to choose from.</p>}
    {picked > MOST && <p role="status" style={{ marginTop: 12 }}>You've picked {picked}. The page shows the first {MOST}.</p>}</>}
    <h3>Personal Projects</h3>{PROJECTS.map((p) => <button key={p.key} className="opt" aria-pressed={own.includes(p.key)} onClick={() => setOwn(own.includes(p.key) ? own.filter((k) => k !== p.key) : [...own, p.key])}><i /><span>{p.title}</span></button>)}
    {!brief && <><h3>What Else?</h3><Check k="years" label="Years of experience" /><Check k="deals" label="Closed deals won" />{agreed > 0 && <Check k="quotes" label={agreed === 1 ? "One quote, without a name" : `${agreed} quotes, without names`} />}</>}<button className="lk" style={{ marginTop: 14 }} onClick={() => open({ t: "profile" })}>Edit name and contact details</button>
    <h3>Send It</h3>
    {sharing === false && <p className="dim">Private links aren't switched on yet. For now, use <b>Save as PDF</b>.</p>}
    {sharing && !form.open && <><p className="dim" style={{ marginBottom: 12 }}>A link opens a frozen copy of this page. Later changes don't affect it. When you turn it off or it expires, it's deleted. The app never asks who you send it to. You'll see when it's opened or saved as a PDF.</p><button className="btn" disabled={(!brief && !page.stories.length)} onClick={() => { setMade(undefined); setForm({ ...form, open: true }); }}>Create a link</button></>}
    {sharing && form.open && <form onSubmit={(e) => { e.preventDefault(); create(); }}><label className="field"><span>Works for</span><select className="txt" value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}>{[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>
      <label className="check" style={{ margin: "14px 0", alignItems: "start" }}><input type="checkbox" required checked={form.read} onChange={(e) => setForm({ ...form, read: e.target.checked })} />I've read the whole page. It has nothing confidential, and no company names.</label>
      <div className="row"><button className="btn">Create link</button><button type="button" className="btn q" onClick={() => setForm({ ...form, open: false })}>Cancel</button></div></form>}
    {made && <div role="status" style={{ marginTop: 16 }}><b>Copy this now. It's shown only once.</b><input className="txt" readOnly aria-label="Your link" style={{ marginTop: 8 }} value={made.url} onFocus={(e) => e.target.select()} /><div className="row" style={{ marginTop: 8 }}><button className="btn" onClick={() => navigator.clipboard.writeText(made.url).then(() => setMade({ ...made, copied: "Copied." }), () => setMade({ ...made, copied: "Select the link and copy it." }))}>Copy link</button>{made.copied}</div></div>}
    {error && <p className="error" role="alert">{error}</p>}
    {live.map((l) => <div key={l.id} className="li" style={{ marginTop: 8 }}><span><b>{l.audience} page</b><small>Made {when(l.created_at)}. Works until {short(l.expires_at.slice(0, 10))}</small><Visits l={l} when={when} /></span><button className="lk" style={{ flex: "none" }} onClick={() => run(() => api("POST", `links/${l.id}/off`), "Link turned off and deleted").catch((e: Error) => setError(e.message))}>Turn off</button></div>)}
  </div><PortfolioPage p={page} />{full && <button id="back" className="btn" onClick={() => setFull(false)}>Close full screen</button>}</div></>;
}
