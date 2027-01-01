import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Actions, Field } from "../career/Forms.tsx";
import { api, plural, type Described } from "../data.ts";
import { allWins, customers, usd } from "../deals/logic.ts";
import { detailOf, INDUSTRIES, REVENUES, says, unsorted } from "./customers.ts";

/** Every customer won, by description, with the industry and size the customer list uses. */
export function CustomerDetails() {
  const { s, open } = useApp(), list = customers(allWins(s.deals, s.past)), left = unsorted(s).length;
  const order = [...list].sort((a, b) => Number(Boolean(detailOf(s, a.name))) - Number(Boolean(detailOf(s, b.name))) || b.total - a.total);
  return <><h2>Customer Details</h2><p style={{ marginTop: 10 }}>The industry and size of each customer, for your portfolio's customer list.</p>
    <p className="dim" style={{ margin: "8px 0 20px" }}>{!list.length ? "Customers show up here once you win a deal." : left ? `${plural(left, "customer")} of ${list.length} still ${left === 1 ? "needs" : "need"} an industry.` : `All ${list.length} have an industry.`}</p>
    {order.map((c) => { const d = detailOf(s, c.name); return <button key={c.name} className="li" style={{ overflowWrap: "anywhere" }} onClick={() => open({ t: "customer-detail", id: c.name, back: true })}><span><b>{c.name}</b><small>{d ? `${d.industry}.${d.fortune ? ` Fortune ${d.fortune}.` : ""}${d.revenue ? ` ${d.revenue}.` : ""}` : "No industry yet"}</small></span><b style={{ flex: "none" }}>{usd(c.total)}</b></button>; })}</>;
}

export function CustomerDetailForm({ name, back }: { name: string; back?: boolean }) {
  const { s, run, open, close, setDirty } = useApp(), was = detailOf(s, name);
  const [v, setV] = useState({ industry: was?.industry ?? "", fortune: was?.fortune ?? null, revenue: was?.revenue ?? null } as Omit<Described, "name">), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof v>) => { setDirty(true); setV({ ...v, ...p }); }, done = () => { setDirty(false); if (back) open({ t: "customer-details" }); else close(); };
  const save = () => { setBusy(true); setError(""); run(() => api("PUT", "customer-details", { ...v, name }), "Saved").then(done, (x: Error) => { setError(x.message); setBusy(false); }); };
  return <form onSubmit={(e) => { e.preventDefault(); save(); }}>{back && <button type="button" className="lk" onClick={() => open({ t: "customer-details" })}>All customers</button>}
    <h2 className="acct">{name}</h2><p className="dim" style={{ marginTop: 6 }}>People see: <b>{says(name, v)}</b>{v.revenue && `, ${v.revenue} revenue`}</p>
    <Field label="Industry"><select className="txt" required value={v.industry} onChange={(e) => set({ industry: e.target.value })}><option value="" disabled>Pick one</option>{INDUSTRIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
    <Field label="Fortune list" hint="By the latest list."><select className="txt" value={v.fortune ?? ""} onChange={(e) => set({ fortune: (Number(e.target.value) || null) as Described["fortune"] })}><option value="">Not on it</option><option value="100">Fortune 100</option><option value="500">Fortune 500</option></select></Field>
    <Field label="Last reported yearly revenue" hint="A range, never an exact amount."><select className="txt" value={v.revenue ?? ""} onChange={(e) => set({ revenue: e.target.value || null })}><option value="">Not reported</option>{REVENUES.map((x) => <option key={x}>{x}</option>)}</select></Field>
    <Actions busy={busy} error={error} /></form>;
}
