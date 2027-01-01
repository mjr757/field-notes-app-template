import { useRef, useState } from "react";
import { useApp } from "../app-context.ts";
import { addDays, api, headline, isWeekend, lines, long, looseEnds, mentioned, monday, monthName, plural, short, sunday, today, weekday, type Note, type Open } from "../data.ts";
import { reads } from "../career/years.ts";
import { named, stageName, suggested } from "../deals/logic.ts";
import { titleOf } from "../people/logic.ts";
import { PageHead } from "../shell/Head.tsx";
import { offName, offOn, offSpan, TimeOffPicker, type Pick } from "./TimeOff.tsx";

const DRAFT = "field-notes-draft"; // kept on this device only, until filed
const go = (h: string) => { location.hash = h; };
const real = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime());

export function Journal({ lens = "day", on }: { lens?: string; on?: string }) {
  const { s } = useApp();
  const shown = s.notes.filter((n) => !n.hidden_at), day = real(on) && on! <= today() ? on! : today();
  return <><PageHead title="Journal" lead="Write a few lines a day. The week and month put themselves together." help="journal" views={<div className="seg">{["day", "week", "month"].map((x) => <button key={x} aria-pressed={lens === x} onClick={() => go(x === "day" ? "journal" : `journal/${x}`)}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>} />
    <section className="pad"><div className="in">{lens === "week" ? <Week start={monday(day)} all={shown} /> : lens === "month" ? <Month first={`${day.slice(0, 7)}-01`} all={shown} /> : real(on) && day !== today() ? <Past day={day} all={shown} /> : <Day all={shown} />}</div></section></>;
}

function Day({ all }: { all: Note[] }) {
  const { s, open, run } = useApp();
  const now = today();
  const [text, setText] = useState(() => { try { return localStorage.getItem(DRAFT) ?? ""; } catch { return ""; } });
  const [date, setDate] = useState(now), [error, setError] = useState(""), [busy, setBusy] = useState(false), [count, setCount] = useState(7), [removed, setRemoved] = useState(false);
  const [pick, setPick] = useState<Pick>();
  const showPick = (p: Pick) => { setPick(p); setTimeout(() => document.getElementById("timeoff")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: innerWidth < 861 ? "start" : "nearest" }), 30); };
  const id = useRef(crypto.randomUUID()), [yes, setYes] = useState<string[]>([]);
  const write = (t: string) => { setText(t); try { if (t) localStorage.setItem(DRAFT, t); else localStorage.removeItem(DRAFT); } catch { /* private browsing */ } };
  const file = async () => {
    if (!text.trim()) return setError("Write something first. One line is enough.");
    setBusy(true); setError("");
    const noteId = id.current;
    try {
      const accepted = offers.filter((o) => yes.includes(o.key)), missed: string[] = [];
      await run(async () => {
        await api("POST", "notes", { id: noteId, entry_date: date, raw_text: text });
        // The entry is safe by now, so a deal that can't be updated never costs them their words.
        for (const o of accepted) await api("POST", `deals/${o.d.id}/steps`, { stage: o.stage, on: date }).catch((e: Error) => missed.push(`${o.d.name}: ${e.message}`));
      }, accepted.length ? "Filed, with your deal updates" : "Filed. It's in this week and this month too", accepted.length ? undefined : () => api("POST", `notes/${noteId}/hide`).then(() => write(text)));
      id.current = crypto.randomUUID(); write(""); setDate(today()); setYes([]); if (missed.length) setError(`Your entry was filed, but a deal couldn't be updated. ${missed.join(" ")}`);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const blank: string[] = [], oldest = all.at(-1)?.entry_date;
  for (let d = addDays(now, -1); oldest && blank.length < 3 && d > oldest && d > addDays(now, -15); d = addDays(d, -1)) if (!isWeekend(d) && !offOn(s.time_off, d) && !all.some((n) => n.entry_date === d)) blank.push(d);
  const dateOff = offOn(s.time_off, date), shownDays = all.slice(0, count), from = shownDays.at(-1)?.entry_date ?? now;
  const recent = [...shownDays.map((n) => ({ on: n.entry_date, n, t: undefined })), ...s.time_off.filter((t) => t.start_date <= now && t.end_date >= from).map((t) => ({ on: t.start_date, n: undefined, t }))].sort((a, b) => b.on.localeCompare(a.on));
  const hidden = s.notes.filter((n) => n.hidden_at), people = mentioned(text, s.people), todo = looseEnds(text), about = s.deals.filter((d) => named(text, d)), offers = about.flatMap((d) => { const stage = suggested(text, d); return stage ? [{ d, stage, key: `${d.id}:${stage}` }] : []; });
  const isDone = (n: Note, l: string) => s.done.some((d) => d.journal_entry_id === n.id && d.line === l);
  const ends = all.filter((n) => n.entry_date > addDays(now, -60)).flatMap((n) => [...new Set(looseEnds(n.raw_text))].map((l) => ({ n, l, done: isDone(n, l) }))).filter((x) => !x.done || x.n.entry_date > addDays(now, -7)).slice(0, 8);
  const week = all.filter((n) => n.entry_date >= monday(now));
  return <div className="jr"><div className="box"><div className="page"><h2 style={{ marginBottom: 18 }}>{long(date)}</h2>
    <label htmlFor="draft" style={{ fontWeight: 600, display: "block", marginBottom: 8 }}>What happened{date === now ? " today" : ""}?</label>
    <textarea id="draft" maxLength={20000} value={text} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") file(); }} placeholder="What moved, who you helped, what you learned. No customer names." />
    <div className="noticed" style={{ margin: "12px 0 18px" }}>{about.map((d) => <span key={d.id}>{d.name}</span>)}{offers.map((o) => <button key={o.key} type="button" className="mv" aria-pressed={yes.includes(o.key)} onClick={() => setYes(yes.includes(o.key) ? yes.filter((x) => x !== o.key) : [...yes, o.key])}>{yes.includes(o.key) ? "Will update" : "Update"} {o.d.name}: {stageName(o.stage).toLowerCase()}</button>)}{people.map((p) => <span key={p.id}>{p.name}</span>)}{todo.map((t, i) => <span key={i}>To do: {t}</span>)}{!people.length && !todo.length && !about.length && <p className="dim">Write “Need to…” and it becomes a loose end.</p>}</div>
    {dateOff && <p style={{ marginBottom: 14, fontWeight: 600 }}>{long(date)} is marked as time off: {offName(dateOff)}. You can still write something.</p>}
    {error && <p className="error" role="alert" style={{ marginBottom: 14 }}>{error}</p>}
    <div className="row"><button className="btn" onClick={file} disabled={busy}>{busy ? "Filing…" : "File this entry"}</button><label className="row">Date <input className="txt" style={{ width: "auto" }} type="date" value={date} max={now} onChange={(e) => e.target.value && e.target.value <= now && setDate(e.target.value)} /></label></div>
    {blank.length > 0 && <p className="dim" style={{ marginTop: 14 }}>Blank days: {blank.map((d) => <button key={d} className="lk" style={{ marginRight: 14, minHeight: 32 }} onClick={() => { setDate(d); document.getElementById("draft")?.focus(); }}>{weekday(d)}, {short(d)}</button>)}<br />Weren't working? <button className="lk" style={{ minHeight: 32 }} onClick={() => showPick({ start_date: blank[0], end_date: blank[0] })}>Mark time off</button></p>}
    <h3 style={{ margin: "38px 0 14px" }}>Recent Days</h3>
    {recent.map(({ n, t }) => n ? <Entry key={n.id} n={n} /> : <button key={t!.id} className="offrow" onClick={() => showPick({ ...t! })}><b>{offName(t!)}</b><span>{offSpan(t!)}</span></button>)}{!all.length && <p>Nothing filed yet. Your first entry will appear here.</p>}
    {all.length > count && <button className="chip mt" onClick={() => setCount(count * 2)}>Show older</button>}
  </div></div>
  <div className="side">
    <div><h3>This Week So Far</h3>{week.map((n) => <button key={n.id} className="li" onClick={() => open({ t: "note", id: n.id })}><b>{headline(n)}</b><small>{weekday(n.entry_date)}</small></button>)}{!week.length && <p className="dim">Nothing yet this week.</p>}</div>
    {ends.length > 0 && <div><h3>Loose Ends</h3><p className="dim" style={{ marginBottom: 10 }}>Things you wrote that you'd do.</p>{ends.map(({ n, l, done }) => <button key={n.id + l} className="li ck" aria-pressed={done} onClick={() => run(() => api("POST", `notes/${n.id}/done`, { line: l, done: !done })).catch((e: Error) => setError(e.message))}><i /><span>{l[0].toUpperCase() + l.slice(1)}<small>From {short(n.entry_date)}</small></span></button>)}</div>}
    <div><h3>People</h3><p className="dim" style={{ marginBottom: 12 }}>Add who you work with, and every entry that mentions them is found for you.</p><div className="row">{s.people.length > 0 && <select className="txt" aria-label="Choose a person" value="" onChange={(e) => open({ t: "person", id: e.target.value })}><option value="" disabled>Choose a person</option>{s.people.map((p) => { const t = titleOf(s, p); return <option key={p.id} value={p.id}>{t ? `${p.name}, ${t}` : p.name}</option>; })}</select>}<button className="chip" style={{ borderStyle: "dashed" }} onClick={() => open({ t: "edit-person" })}>Add a person</button><a className="lk" style={{ color: "inherit", display: "inline-flex", alignItems: "center", minHeight: 44 }} href="#people">See everyone</a></div></div>
    {s.email && <div><h3>Reminders</h3><p className="dim">{s.reminder?.enabled ?? true ? "You get an email at 5am after a workday with nothing added." : "The 5am email is off."}</p><button className="btn q" style={{ marginTop: 12 }} onClick={() => open({ t: "remind" })}>Change reminders</button></div>}
    <div><h3>Someone Said Something Nice?</h3><p className="dim">Save it while you remember the words.</p><button className="btn q" style={{ marginTop: 12 }} onClick={() => open({ t: "edit-praise" })}>Save praise</button></div>
    {hidden.length > 0 && <div><h3>Removed Entries</h3><button className="lk" onClick={() => setRemoved(!removed)}>{removed ? "Hide them" : `Show ${hidden.length}`}</button>{removed && hidden.map((n) => <button key={n.id} className="li gone" onClick={() => open({ t: "note", id: n.id })}><b>{headline(n)}</b><small>{short(n.entry_date)}</small></button>)}</div>}
    <TimeOffPicker all={all} pick={pick} setPick={setPick} />
  </div></div>;
}

const Past = ({ day, all }: { day: string; all: Note[] }) => <div className="box" style={{ maxWidth: 820 }}><div className="page"><h2 style={{ marginBottom: 18 }}>{long(day)}</h2><button className="btn q" style={{ marginBottom: 22 }} onClick={() => go("journal")}>Back to today</button>{all.filter((n) => n.entry_date === day).map((n) => <Entry key={n.id} n={n} />)}{!all.some((n) => n.entry_date === day) && <p>Nothing was written that day.</p>}</div></div>;

function Roundup({ list, all, name }: { list: Note[]; all: Note[]; name: string }) {
  const { s, open } = useApp();
  const days = new Set(list.map((n) => n.entry_date)).size, ids = new Set(list.map((n) => n.id));
  const stories = s.accomplishments.filter((a) => a.journal_entry_id && ids.has(a.journal_entry_id)), people = mentioned(list.map((n) => n.raw_text).join("\n"), s.people);
  const words = list.reduce((t, n) => t + n.raw_text.trim().split(/\s+/).length, 0);
  const title = !list.length ? "Nothing Written Yet" : stories.length ? (stories.length === 1 ? "One New Career Bullet" : `${stories.length} New Career Bullets`) : list.length === 1 ? headline(list[0]) : `${days} ${days === 1 ? "Day" : "Days"} On The Record`;
  return <div className="sumry"><div><h2>{title}</h2><p className="t">{!list.length ? (all.length ? `Entries you file for ${name} are gathered here.` : "File your first entry and it's gathered here.") : stories.length ? `From ${name}, now part of your career record.` : `Nothing from ${name} is in your career record yet. Is one of these worth keeping?`}</p>
    <div className="row" style={{ marginTop: 16 }}>{people.map((p) => <button key={p.id} className="lk" style={{ textDecorationColor: "currentColor" }} onClick={() => open({ t: "person", id: p.id })}>{p.name}</button>)}</div></div>
    <div className="facts"><div><b>{list.length}</b>{list.length === 1 ? "entry" : "entries"}</div><div><b>{people.length}</b>{people.length === 1 ? "person" : "people"} mentioned</div><div><b>{stories.length}</b>{stories.length === 1 ? "career bullet" : "career bullets"}</div><div><b>{words.toLocaleString("en-US")}</b>words written</div></div></div>;
}

const Step = ({ back, on, title }: { back?: string; on?: string; title: string }) => <div className="row" style={{ marginBottom: 20 }}><button className="btn q" disabled={!back} style={back ? undefined : { opacity: 0.35 }} onClick={() => go(back!)}>Earlier</button><b style={{ font: "600 24px/1 var(--head)", padding: "0 8px" }}>{title}</b><button className="btn q" disabled={!on} style={on ? undefined : { opacity: 0.35 }} onClick={() => go(on!)}>Later</button></div>;

function Week({ start, all }: { start: string; all: Note[] }) {
  const { s, open } = useApp();
  const now = today(), end = addDays(start, 6), list = all.filter((n) => n.entry_date >= start && n.entry_date <= end), oldest = all.at(-1)?.entry_date ?? now;
  const keep = list.filter((n) => !s.accomplishments.some((a) => a.journal_entry_id === n.id));
  // Weekend days appear only when something was written on them.
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i)).filter((d, i) => i < 5 || list.some((n) => n.entry_date === d));
  return <><Step title={`${short(start)} to ${short(days.at(-1)!)}`} back={start > oldest ? `journal/week/${addDays(start, -7)}` : undefined} on={addDays(start, 7) <= now ? `journal/week/${addDays(start, 7)}` : undefined} />
    <Roundup list={list} all={all} name="this week" />
    <div className="wk" style={{ "--n": days.length } as React.CSSProperties}>{days.map((d) => { const x = list.filter((n) => n.entry_date === d).reverse(), t = offOn(s.time_off, d); return <div key={d} className={`${d === now ? "now" : ""} ${t ? "offday" : x.length ? "" : "none"}`}><h3>{weekday(d)} {Number(d.slice(8))}</h3>{x.map((n) => { const h = headline(n), rest = lines(n).join(" ").slice(h.replace(/…$/, "").length).replace(/^[.\s]+/, ""); return <button key={n.id} onClick={() => open({ t: "note", id: n.id })}><b>{h}</b>{rest.length > 110 ? `${rest.slice(0, 108)}…` : rest}</button>; })}{t ? <span className="offtag">{offName(t)}</span> : !x.length && d <= now && <span className="dim">No entry</span>}</div>; })}</div>
    {keep.length > 0 && <><h2 style={{ margin: "52px 0 6px" }}>Worth Keeping?</h2><p className="dim">Entries that aren't in your career record yet. A minute now saves an hour at review time.</p><div style={{ marginTop: 14, maxWidth: 820 }}>{keep.map((n) => <div key={n.id} className="li"><span><b>{headline(n)}</b><small>{weekday(n.entry_date)}</small></span><button className="lk" style={{ flex: "none" }} onClick={() => open(bulletFrom(n, s.roles))}>Add as a career bullet</button></div>)}</div></>}</>;
}

function Month({ first, all }: { first: string; all: Note[] }) {
  const { s } = useApp();
  const now = today(), m = first.slice(0, 7), list = all.filter((n) => n.entry_date.startsWith(m)), oldest = all.at(-1)?.entry_date ?? now, next = addDays(first, 32).slice(0, 7), prev = addDays(first, -1).slice(0, 7);
  const weekend = list.some((n) => isWeekend(n.entry_date)), cols = weekend ? 7 : 5, cells: (string | null)[] = [];
  for (let w = sunday(first); w.slice(0, 7) <= m; w = addDays(w, 7)) { const row = Array.from({ length: cols }, (_, i) => addDays(w, weekend ? i : i + 1)).map((d) => (d.startsWith(m) ? d : null)); if (row.some(Boolean)) cells.push(...row); }
  return <><Step title={monthName(first)} back={m > oldest.slice(0, 7) ? `journal/month/${prev}-01` : undefined} on={next <= now.slice(0, 7) ? `journal/month/${next}-01` : undefined} />
    <Roundup list={list} all={all} name={monthName(first)} />
    <div className="cal" style={{ "--n": cols } as React.CSSProperties}>{(weekend ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri"]).map((d) => <div key={d} className="h">{d}</div>)}
      {cells.map((d, i) => { const x = d ? list.filter((n) => n.entry_date === d) : [], t = d && offOn(s.time_off, d); return !d ? <div key={i} /> : x.length ? <button key={d} className={x.some((n) => s.accomplishments.some((a) => a.journal_entry_id === n.id)) ? "hot" : ""} aria-label={`${short(d)}, ${plural(x.length, "entry", "entries")}`} data-tip={x.map(headline).join("\n")} onClick={() => go(d === now ? "journal" : `journal/day/${d}`)}><b>{Number(d.slice(8))}</b><span>{headline(x[0])}</span></button> : <div key={d} className={t ? "e offday" : "e"}><b>{Number(d.slice(8))}</b>{t && <span className="offtag">{offName(t)}</span>}</div>; })}</div>
    <p className="dim" style={{ marginTop: 12 }}>Tan days became a bullet in your career. Striped days are time off. Pick any day to read it.</p></>;
}

export function Links({ n }: { n: Note }) {
  const { s, open } = useApp();
  const made = s.accomplishments.filter((a) => a.journal_entry_id === n.id);
  return <div className="tags">{s.deals.filter((d) => named(n.raw_text, d)).map((d) => <button key={d.id} className="lk" onClick={() => open({ t: "deal", id: d.id })}>{d.name}</button>)}{mentioned(n.raw_text, s.people).map((p) => <button key={p.id} className="lk" onClick={() => open({ t: "person", id: p.id })}>{p.name}</button>)}{made.map((a) => <button key={a.id} className="lk" onClick={() => open({ t: "accomplishment", id: a.id })}>{reads(a).length > 70 ? `${reads(a).slice(0, 68)}…` : reads(a)}</button>)}{!made.length && !n.hidden_at && <button className="lk" onClick={() => open(bulletFrom(n, s.roles))}>Add as a career bullet</button>}</div>;
}
export function Entry({ n }: { n: Note }) {
  const { open } = useApp();
  return <article className="ent"><button onClick={() => open({ t: "note", id: n.id })} aria-label={`Open the entry from ${long(n.entry_date)}`} style={{ alignSelf: "start" }}><time>{weekday(n.entry_date)}<br />{short(n.entry_date)}</time></button><div><p className="pre">{n.raw_text}</p><Links n={n} /></div></article>;
}

/** Starts a bullet from an entry: same date, the role held then, the first line as its words. */
export function bulletFrom(n: Note, roles: { id: string; start_date: string; end_date: string | null }[]): Open {
  const role = roles.find((r) => r.start_date <= n.entry_date && (!r.end_date || r.end_date >= n.entry_date)) ?? roles[0];
  return { t: "edit-accomplishment", from: { journal_entry_id: n.id, happened_on: n.entry_date, title: lines(n)[0]?.slice(0, 1000) ?? "", private_text: n.raw_text.slice(0, 8000), ...(role ? { role_id: role.id } : {}) } };
}
