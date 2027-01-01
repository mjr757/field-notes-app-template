import { useState } from "react";
import { useApp } from "../app-context.ts";
import { Field } from "../career/Forms.tsx";
import { api } from "../data.ts";
import { counted, full, rateFor, TERMS } from "./logic.ts";

/** What the owner picked for a multi-year win: not settled, none, the percentage it already has, this year's rate, or already in the amount. */
export type Choice = "" | "none" | "keep" | "add" | "in";
interface Won { years: number | null; on: string | null; uplift: number | null }
interface Now { years: number | null; on: string | null; tracked: boolean }
const yearOf = (on: string | null) => on?.slice(0, 4);
/** The starting choice. A deal keeps its own percentage, whatever the rates say now. An older deal is never raised without the owner. */
function starts(was: Won, now: Now, rate: number | null): Choice {
  if (was.uplift !== null && was.years === now.years && yearOf(was.on) === yearOf(now.on)) return was.uplift ? "keep" : "none";
  return rate !== null && (now.tracked || was.uplift !== null) ? "add" : "";
}
/** The choice and what to send for it. Null leaves the amount exactly as typed. */
export function settle(was: Won, now: Now, rate: number | null, picked: Choice | undefined) {
  if (!now.on || !now.years || now.years < 2) return { choice: "" as Choice, uplift: null };
  const start = starts(was, now, rate), choice = picked === undefined || (picked === "keep" && start !== "keep") || (rate === null && (picked === "add" || picked === "in")) ? start : picked;
  return { choice, uplift: choice === "" ? null : { pct: choice === "none" ? 0 : choice === "keep" ? was.uplift! : rate!, included: choice === "in" } };
}

export function UpliftPick({ was, now, amount, picked, set }: { was: Won; now: Now; amount: number; picked: Choice | undefined; set: (c: Choice) => void }) {
  const { s } = useApp(), rate = rateFor(s.uplifts, now.on, now.years), { choice, uplift } = settle(was, now, rate, picked), keeps = starts(was, now, rate) === "keep", year = yearOf(now.on);
  if (!now.on || !now.years || now.years < 2) return null;
  const none = rate === null && !keeps;
  const says = !uplift ? `${none ? `${year} has no uplift rate for ${now.years} years. ` : ""}Stays at ${full(amount)}${now.tracked ? "." : " until you say."}` : uplift.included ? `Stays at ${full(amount)}: ${full(Math.round(amount / (1 + uplift.pct / 100)))} a year plus ${uplift.pct}%.` : `Counts as ${full(counted(amount, uplift.pct))} in ${year}.`;
  return <Field label="Quota uplift" hint={says}><select className="txt" value={choice} onChange={(e) => set(e.target.value as Choice)}>
    <option value="">{now.tracked ? "Not added yet" : "Not sure yet"}</option>
    {keeps && <option value="keep">Add {was.uplift}%{rate !== was.uplift ? ", kept from before" : ""}</option>}
    {rate !== null && !(keeps && rate === was.uplift) && <option value="add">Add {rate}%{keeps ? `, the ${year} rate now` : ""}</option>}
    {rate !== null && rate > 0 && was.uplift === null && <option value="in">{rate}% is already in the amount</option>}
    <option value="none">No uplift</option></select></Field>;
}

/** Under a new deal's contract length: what it will count as. */
export function UpliftNote({ years, on, won, amount }: { years: number | null; on: string; won: boolean; amount: number }) {
  const { s } = useApp(), rate = rateFor(s.uplifts, on, years), year = yearOf(on);
  if (!years || years < 2) return null;
  return <p className="dim" style={{ marginTop: 8 }}>{rate === null ? `${year} has no uplift rate for ${years} years, so nothing is added yet.` : `${won ? "Adds" : `If it closes in ${year}, it adds`} ${rate}%${amount ? ` and counts as ${full(counted(amount, rate))}` : ""}.`}</p>;
}

/** Each year's comp plan has its own rates. A year without them stays empty until the owner fills it in. */
export function UpliftRates({ year }: { year: number }) {
  const { s, run, close, setDirty } = useApp(), sizes = TERMS.filter((n) => n > 1);
  const of = (y: number) => Object.fromEntries(sizes.map((n) => [n, String(s.uplifts.find((r) => r.year === y && r.years === n)?.pct ?? "")]));
  const [v, setV] = useState<Record<number, string>>(of(year)), [error, setError] = useState("");
  const before = Math.max(0, ...s.uplifts.map((r) => r.year).filter((y) => y < year)), blank = sizes.every((n) => !v[n]);
  return <form onSubmit={(e) => { e.preventDefault(); run(() => api("PUT", "uplifts", { year, rates: sizes.map((n) => ({ years: n, pct: v[n] === "" ? null : Number(v[n]) })) }), `${year} uplift saved`).then(close, (x: Error) => setError(x.message)); }}><h3>Multi-Year Uplift In {year}</h3>
    <p className="dim" style={{ marginTop: 6 }}>Extra quota credit for longer contracts that close in {year}. Deals that already have an uplift keep it when you change these.</p>
    {blank && before > 0 && <p style={{ marginTop: 12 }}>{year} has no rates yet, so nothing is added. <button type="button" className="lk" onClick={() => { setDirty(true); setV(of(before)); }}>Start from {before}'s rates</button></p>}
    <div className="pair">{sizes.map((n) => <Field key={n} label={`${n} years, %`}><input className="txt" type="number" inputMode="decimal" min={0} max={200} step={0.1} value={v[n]} onChange={(e) => { setDirty(true); setV({ ...v, [n]: e.target.value }); }} /></Field>)}</div>
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" style={{ marginTop: 20 }}>Save uplift</button></form>;
}
