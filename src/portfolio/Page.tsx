import { Builds, One, Two, Values } from "./Brief.tsx";
import { Customers } from "./Customers.tsx";
import type { CustomerList } from "./customers.ts";
import type { Project } from "./projects.ts";
import { Projects, type Career } from "./Projects.tsx";
import type { Results } from "./results.ts";
import type { Words } from "./words.ts";

/** What a stranger sees. Used for the owner's preview and for the public page, so the two can't differ. */
export interface Snapshot {
  name: string; pitch: string; location: string; email: string; linkedin: string;
  numbers: { big: string; label: string }[];
  stories: { title: string; years: { year: string; value: string; note: string }[]; metric: string; about: string; situation: string; action: string; result: string }[];
  quotes: { quote: string; who: string }[];
  career?: Career;
  /** Set once the owner has written their portfolio words. The page then takes its three-page form. */
  brief?: Pick<Words, "role" | "hook" | "about" | "claims" | "extra" | "values" | "before" | "note"> & { projects?: Words["projects"] };
  results?: Results;
  /** Industries and sizes only. The owner chooses to add this page. */
  customers?: CustomerList;
  projects?: Project[]; // pages shared before projects existed have none
}

/** Only ordinary web and email links are ever made clickable. */
const web = (u: string) => { const t = u.trim(); if (!t) return null; try { const x = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return x.hostname.includes(".") ? x.href : null; } catch { return null; } };

export function Hero({ name, pitch }: { name: string; pitch: string }) {
  return <header className="hero"><div className="tx"><h1 className={name.length > 24 ? "wrap" : ""}>{name || "Your name"}</h1>{pitch && <p>{pitch}</p>}</div></header>;
}
export function Talk({ title = "Let's talk", ...p }: { title?: string; email: string; linkedin: string; location: string }) {
  const link = web(p.linkedin), mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim()) ? p.email.trim() : null;
  return <footer className="b talk"><h2>{title}</h2>{(mail || link || p.location) ? <p>{mail && <a href={`mailto:${mail}`}>{mail}</a>}{link && <a href={link} rel="noopener noreferrer" target="_blank">LinkedIn</a>}{p.location && <span>{p.location}</span>}</p> : <p>Your email and LinkedIn go here.</p>}</footer>;
}

function Work({ p, title }: { p: Snapshot; title: string }) {
  return <section className="b light"><h2>{title}</h2>{p.stories.map((s, i) => <article key={i} className={`case ${s.metric ? "" : "solo"}`}>{s.metric && <b className={s.metric.length > 13 ? "long" : s.metric.length > 8 ? "mid" : ""}>{s.metric}</b>}<div><h3>{s.title}</h3>{s.years?.length > 0 && <div className="pyrs">{s.years.map((y, k) => <div key={k}><span className="dim">{y.year}</span><b>{y.value}</b>{y.note}</div>)}</div>}{s.about && <p className="dim">{s.about}</p>}
      <dl>{([["The problem", s.situation], ["What I did", s.action], ["What changed", s.result]] as const).map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></article>)}{!p.stories.length && <p>Pick at least one piece of work to include.</p>}</section>;
}
const Quotes = ({ p, title }: { p: Snapshot; title: string }) => (p.quotes.length > 0 ? <section className="b"><h2>{title}</h2><div className="said">{p.quotes.map((q, i) => <figure key={i}><blockquote>“{q.quote}”</blockquote><figcaption className="dim">{q.who}</figcaption></figure>)}</div></section> : null);

/** Three printed pages: who the owner is, the results, then their values and projects. Work, quotes and the customer list are extra pages. */
function Brief({ p }: { p: Snapshot }) {
  return <div className="pf brief"><div className="sheet1"><One p={p} /></div>
    {p.results && <div className="sheet1"><Two p={p} /></div>}
    {p.stories.length > 0 && <div className="more1"><Work p={p} title="Selected Work" /></div>}
    {p.quotes.length > 0 && <div className="more1"><Quotes p={p} title="What It's Like To Work With Me" /></div>}
    {p.customers && <div className="sheet1"><Customers c={p.customers} /></div>}
    <div className="sheet1"><Values list={p.brief!.values} /><Builds list={p.projects ?? []} own={p.brief!.projects} /><Talk title="Let's Talk" email={p.email} linkedin={p.linkedin} location={p.location} /></div>
  </div>;
}

export function PortfolioPage({ p }: { p: Snapshot }) {
  if (p.brief) return <Brief p={p} />;
  return <div className="pf">
    <Hero name={p.name} pitch={p.pitch} />
    {p.numbers.length > 0 && <div className="nums">{p.numbers.map((n) => <div key={n.label}><b>{n.big}</b>{n.label}</div>)}</div>}
    <Work p={p} title="Selected work" />
    <Quotes p={p} title="What it's like to work with me" />
    {p.projects && p.projects.length > 0 && <Projects list={p.projects} career={p.career} name={p.name} />}
    <Talk email={p.email} linkedin={p.linkedin} location={p.location} />
  </div>;
}
