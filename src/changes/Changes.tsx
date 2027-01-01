import { useState } from "react";
import { PageHead } from "../shell/Head.tsx";
import { SCREENS } from "../shell/Nav.tsx";
import { REPO } from "../brand.ts";
import { LOG, type Change } from "./log.ts";

const VIEWS = [["all", "Everything"], ["seen", "What you see"], ["behind", "Behind the scenes"]] as const;
const say = (date: string, o: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
const group = (list: Change[], key: (c: Change) => string) => { const m = new Map<string, Change[]>(); for (const c of list) m.set(key(c), [...(m.get(key(c)) ?? []), c]); return [...m]; };

export function Changes() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("all");
  const list = LOG.filter((c) => view === "all" || (view === "behind") === !!c.behind);
  return <><PageHead title="Change Log" help="changes" lead={`${LOG.length} updates since ${say(LOG.at(-1)!.date, { month: "long", day: "numeric", year: "numeric" })}, newest first.`}
    views={VIEWS.map(([id, label]) => <button key={id} className="chip" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)} />
    <section className="pad"><div className="in">{group(list, (c) => c.date.slice(0, 7)).map(([month, inMonth], i) => <details key={month} className="clm" open={i < 2}>
      <summary><h2>{say(`${month}-01`, { month: "long", year: "numeric" })}</h2><span className="dim">{inMonth.length} {inMonth.length === 1 ? "update" : "updates"}</span></summary>
      <ul>{inMonth.map((c) => <li key={c.date + c.title}><time dateTime={c.date}>{say(c.date, { month: "short", day: "numeric" })}</time><div><h3>{c.title}</h3><p>{c.what}</p></div><Where c={c} /></li>)}</ul>
    </details>)}</div></section></>;
}

/** What kind of change it was, and ways to see it: the screen, and the work on GitHub. */
function Where({ c }: { c: Change }) {
  const screen = SCREENS.find((x) => x.id === c.on);
  return <div className="clw"><span className="dim">{c.kind}</span>{screen ? <a className="lk" href={`#${screen.id}`}>{screen.label}</a> : <span>Whole app</span>}{REPO && c.git !== undefined && <a className="lk" href={`${REPO}/${typeof c.git === "number" ? "pull" : "commit"}/${c.git}`} target="_blank" rel="noreferrer">GitHub {typeof c.git === "number" ? `#${c.git}` : c.git}</a>}</div>;
}
