import { marked } from "marked";
import { useApp } from "../app-context.ts";
import type { Needed } from "../data.ts";
import { PageHead } from "../shell/Head.tsx";
import { BEHIND, HOW, STORED } from "./pages.ts";

const TABS = [["how", "How to use it"], ["needed", "What’s needed"], ["stored", "What’s stored"], ["behind", "Behind the scenes"]] as const;

export function Guide({ part = "how", sub }: { part?: string; sub?: string }) {
  const how = HOW.find((h) => h.id === sub) ?? HOW[0];
  return <><PageHead title="Guide" lead="What each area does, what it needs from you, and what happens behind the scenes." views={<nav className="row" aria-label="Guide pages">{TABS.map(([id, label]) => <a key={id} className="chip" href={`#guide/${id}`} aria-current={part === id ? "page" : undefined}>{label}</a>)}</nav>} />
    <section className="pad"><div className="in">    {part === "needed" ? <NeededList /> : part === "stored" ? <Doc {...STORED} /> : part === "behind" ? <><Backup /><div className="mt"><Doc {...BEHIND} /></div></> : <>
      <nav className="tabs" style={{ marginTop: 0 }} aria-label="Screens">{HOW.map((h) => <a key={h.id} className="lk" href={`#${h.path}`} aria-current={h.id === how.id ? "page" : undefined} style={{ color: "inherit", minHeight: 44, display: "inline-flex", alignItems: "center", marginRight: 12, opacity: h.id === how.id ? 1 : 0.75 }}>{h.label}</a>)}</nav>
      <Doc {...how} /></>}
  </div></section></>;
}

// Trusted text: these files are part of the app, not something typed into it.
const Doc = ({ title, body }: { title: string; body: string }) =>
  <div className="box"><div className="page"><h2 style={{ marginBottom: 14 }}>{title}</h2><div className="doc" dangerouslySetInnerHTML={{ __html: marked.parse(body, { async: false }) }} /></div></div>;

function NeededList() {
  const { s, open, setRoleId } = useApp();
  const groups = new Map<string, Needed[]>();
  for (const n of s.needed) { const k = n.role_id ?? n.area; groups.set(k, [...(groups.get(k) ?? []), n]); }
  const go = (n: Needed) => {
    if (n.area === "notes") { location.hash = "journal"; return; }
    if (!n.role_id && n.sort === 2) { location.hash = "career"; return; }
    if (!n.role_id) return open(n.sort === 1 ? (s.roles[0] ? { t: "role", id: s.roles[0].id } : { t: "edit-role" }) : { t: "profile" });
    setRoleId(n.role_id); location.hash = "career";
  };
  const done = s.needed.filter((n) => n.done).length;
  return <><section className="panel"><div className="row"><b style={{ font: "700 clamp(50px,7vw,84px)/.9 var(--head)", color: "var(--accent)" }}>{done} of {s.needed.length}</b><span>filled in. Pick anything below to work on it.</span></div></section>
    <div className="two mt">{[...groups].map(([k, list]) => <section key={k} className="panel"><div className="row" style={{ marginBottom: 8 }}><h2>{list[0].label}</h2><span className="dim sp">{list.filter((n) => n.done).length} of {list.length}</span></div>
      {list[0].role_id && <p className="dim" style={{ marginBottom: 8 }}>{s.roles.find((r) => r.id === k)?.title}</p>}
      {list.map((n) => <button key={n.sort} className={`need ${n.done ? "done" : ""}`} onClick={() => go(n)}><i aria-hidden="true">{n.done ? "✓" : ""}</i><span>{n.item}</span><span className="dim">{n.done ? "Done" : n.need > 1 ? `${n.have} of ${n.need}` : "Missing"}</span></button>)}</section>)}</div></>;
}

function Backup() {
  const { last_ok, last_error } = useApp().s.backup;
  const stale = !last_ok || Date.now() - new Date(last_ok).getTime() > 48 * 36e5;
  return <section className="panel"><h2>Backups</h2>
    <p className={stale ? "error" : ""} style={{ marginTop: 6 }}>{last_ok ? `Last saved ${new Date(last_ok).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.${stale ? " That’s more than two days ago, so something needs fixing." : ""}` : "No backup yet. Nightly backups begin once the app is online."}</p>
    {last_error && <p className="dim">The latest attempt failed.</p>}
    <a className="btn q mt" href="/api/export" download style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Export everything</a></section>;
}
