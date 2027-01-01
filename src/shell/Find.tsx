import { useEffect, useRef, useState } from "react";
import { useApp } from "../app-context.ts";
import { headline, short, type Open } from "../data.ts";
import { PAGES } from "../guide/pages.ts";
import { titleOf } from "../people/logic.ts";

export function Find({ onClose }: { onClose: () => void }) {
  const { s, open } = useApp();
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const all: { key: string; kind: string; text: string; more: string; go: () => void }[] = [
    ...s.accomplishments.map((a) => ({ key: a.id, kind: a.starred ? "Highlight" : "Bullet", text: a.title, more: [a.metric, a.situation, a.action, a.result, a.private_text, ...a.skills].join(" "), go: () => open({ t: "accomplishment", id: a.id } as Open) })),
    ...s.roles.map((r) => ({ key: r.id, kind: "Role", text: `${r.title}, ${r.company}`, more: `${r.summary} ${r.scope}`, go: () => open({ t: "role", id: r.id }) })),
    ...s.notes.filter((n) => !n.hidden_at).map((n) => ({ key: n.id, kind: `Journal, ${short(n.entry_date)}`, text: headline(n), more: n.raw_text, go: () => open({ t: "note", id: n.id }) })),
    ...s.people.map((p) => ({ key: p.id, kind: titleOf(s, p) || "Person", text: p.name, more: s.places.filter((x) => x.person_id === p.id).map((x) => `${x.company} ${x.title}`).join(" "), go: () => open({ t: "person", id: p.id }) })),
    ...s.deals.map((d) => ({ key: d.id, kind: `Deal, ${d.outcome}`, text: d.name, more: `${d.product} ${d.learned}`, go: () => open({ t: "deal", id: d.id }) })),
    ...s.lost.map((d) => ({ key: d.id, kind: "Lost deal", text: d.name, more: `${d.product} ${d.lost_reason} ${d.learned}`, go: () => open({ t: "lost", id: d.id }) })),
    ...s.past.map((d) => ({ key: d.id, kind: "Past deal", text: d.name, more: `${d.product} ${d.learned}`, go: () => open({ t: "past", id: d.id }) })),
    ...s.criteria.map((c) => ({ key: c.id, kind: "Promotion", text: c.criterion, more: `${c.question} ${c.gap}`, go: () => open({ t: "edit-criterion", id: c.id }) })),
    ...s.praise.map((p) => ({ key: p.id, kind: "Praise", text: p.quote, more: `${p.from_name} ${p.from_role}`, go: () => open({ t: "praise", id: p.id }) })),
    ...PAGES.map((p) => ({ key: p.path, kind: "Guide", text: p.title, more: p.body, go: () => { onClose(); location.hash = p.path; } })),
  ];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = all.filter((x) => { const t = `${x.text} ${x.more}`.toLowerCase(); return words.every((w) => t.includes(w)); });
  return (
    <dialog id="find" ref={ref} aria-label="Find anything" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <input autoFocus aria-label="Find" placeholder="Find a bullet, deal, entry or person" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      <div id="hits">
        {hits.slice(0, 20).map((x) => <button key={x.key} className="li" onClick={x.go}><b>{x.text.length > 110 ? `${x.text.slice(0, 110)}…` : x.text}</b><small>{x.kind}</small></button>)}
        {hits.length > 20 && <p className="dim" style={{ padding: "12px 0" }}>{hits.length - 20} more. Add a word to narrow it down.</p>}
        {!hits.length && <p className="dim" style={{ padding: "14px 0" }}>Nothing found. Try a company, a name or a strength.</p>}
      </div>
    </dialog>
  );
}
