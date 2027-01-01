import { useState } from "react";
import { useApp } from "../app-context.ts";
import { api, long, type Note } from "../data.ts";
import { Links } from "./Journal.tsx";

export function EntryView({ note: n }: { note: Note }) {
  const { run, close } = useApp();
  const [error, setError] = useState("");
  const act = (work: () => Promise<unknown>, message: string, undo?: () => Promise<unknown>, then?: () => void) => run(work, message, undo).then(then, (e: Error) => setError(e.message));
  const hide = () => api("POST", `notes/${n.id}/hide`), restore = () => api("POST", `notes/${n.id}/restore`);
  return <>
    <h2>{long(n.entry_date)}</h2>{n.hidden_at && <p className="dim">You removed this entry.</p>}
    <p className="pre" style={{ fontSize: 20, marginTop: 14 }}>{n.raw_text}</p>
    <h3>Connected To</h3><Links n={n} />
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row" style={{ marginTop: 28 }}>
      {n.hidden_at ? <>
        <button className="btn" onClick={() => act(restore, "Entry restored", hide)}>Restore entry</button>
        <button className="btn q" onClick={() => { if (confirm("Delete this entry permanently? This can't be undone. Backup copies disappear within about 30 days, and anything you copied into a bullet stays there.")) act(() => api("DELETE", `notes/${n.id}`), "Entry deleted permanently", undefined, close); }}>Delete permanently</button>
      </> : <button className="btn q" onClick={() => act(hide, "Entry removed", restore, close)}>Remove entry</button>}
    </div></>;
}
