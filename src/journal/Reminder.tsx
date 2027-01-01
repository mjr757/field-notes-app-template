import { useState } from "react";
import { useApp } from "../app-context.ts";
import { api, short, WORKDAYS } from "../data.ts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function Reminder() {
  const { s, run } = useApp(), r = s.reminder, on = r?.enabled ?? true, [days, setDays] = useState(r?.days ?? WORKDAYS), [error, setError] = useState(""), fail = (e: Error) => setError(e.message);
  const pick = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
    if (!next.length) return setError("Keep at least one day. To stop the email, untick Email me at 5am.");
    setError(""); setDays(next); run(() => api("PUT", "reminder", { days: next }), "Days saved").catch((e: Error) => { setDays(days); fail(e); });
  };
  return <><h2>Reminders</h2><h3>5am Email</h3><p>Sent at 5am Central when a workday went by and nothing was added or changed. It asks about your last workday and skips the days you don't work. You won't get one on a holiday or time off, or the morning after.</p>
    <label className="check" style={{ marginTop: 14 }}><input type="checkbox" checked={on} onChange={(e) => { const enabled = e.target.checked; setError(""); run(() => api("PUT", "reminder", { enabled }), enabled ? "5am email is on" : "5am email is off").catch(fail); }} />Email me at 5am</label>
    {on && <fieldset style={{ border: 0, padding: 0, margin: "20px 0 0" }}><legend style={{ padding: 0, fontWeight: 600 }}>Days you work</legend>
      <div className="days" style={{ marginTop: 10 }}>{[1, 2, 3, 4, 5, 6, 0].map((d) => <label key={d} className="day"><input type="checkbox" checked={days.includes(d)} onChange={() => pick(d)} />{DAYS[d]}</label>)}</div></fieldset>}
    {r?.last_error ? <p className="error" role="alert">The last one didn't send. Check that your address is still verified in Cloudflare.</p> : r?.last_sent_on && <p className="dim" style={{ marginTop: 10 }}>Last sent {short(r.last_sent_on)}.</p>}
    {error && <p className="error" role="alert">{error}</p>}</>;
}
