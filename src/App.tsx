import { useCallback, useEffect, useRef, useState } from "react";
import { Ctx } from "./app-context.ts";
import { Career } from "./career/Career.tsx";
import { load, type Open, type State } from "./data.ts";
import { Changes } from "./changes/Changes.tsx";
import { Dashboard } from "./deals/Dashboard.tsx";
import { Deals } from "./deals/Deals.tsx";
import { Guide } from "./guide/Guide.tsx";
import { Journal } from "./journal/Journal.tsx";
import { People } from "./people/People.tsx";
import { Portfolio } from "./portfolio/Portfolio.tsx";
import { Promotion } from "./promotion/Promotion.tsx";
import { Resume } from "./resume/Resume.tsx";
import { Setup } from "./setup/Setup.tsx";
import { Drawer } from "./shell/Drawer.tsx";
import { Find } from "./shell/Find.tsx";
import { Rail } from "./shell/Nav.tsx";
import { Tip } from "./shell/Tip.tsx";

const route = () => location.hash.slice(1) || "career";

export function App() {
  const [s, setS] = useState<State>();
  const [failed, setFailed] = useState("");
  const [at, setAt] = useState(route);
  const [drawer, setDrawer] = useState<Open>();
  const [finding, setFinding] = useState(false);
  const [roleId, setRoleId] = useState<string>();
  const [toast, setToast] = useState<{ text: string; undo?: () => Promise<unknown> }>();
  const dirty = useRef(false);
  const timer = useRef<number>(undefined);
  const back = useRef<Element | null>(null);

  const refresh = useCallback(async () => { setS(await load()); setFailed(""); }, []);
  const leave = () => !dirty.current || confirm("You have changes that aren't saved. Leave without saving?");
  const close = () => { if (!leave()) return; dirty.current = false; setDrawer(undefined); (back.current as HTMLElement | null)?.focus?.(); };
  const open = (o: Open) => { if (!leave()) return; dirty.current = false; if (!drawer) back.current = document.activeElement; setFinding(false); setDrawer(o); };
  const say = (text: string, undo?: () => Promise<unknown>) => {
    setToast({ text, undo });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(undefined), undo ? 9000 : 3500);
  };
  const run = async (work: () => Promise<unknown>, message?: string, undo?: () => Promise<unknown>) => {
    await work();
    dirty.current = false;
    if (message) say(message, undo);
    await refresh();
  };

  useEffect(() => { refresh().catch((e: Error) => setFailed(e.message)); }, [refresh]);
  useEffect(() => {
    let was = route();
    const hash = () => {
      const next = route();
      if (next === was) return;
      if (!leave()) { history.replaceState(null, "", `#${was}`); return; }
      const moved = !["journal", "people"].some((x) => next.startsWith(x) && was.startsWith(x)); was = next;
      setAt(next); setDrawer(undefined); setFinding(false); dirty.current = false; if (moved) scrollTo(0, 0);
    };
    const focus = () => { if (document.visibilityState === "visible" && !dirty.current) refresh().catch(() => {}); };
    const unload = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    const find = () => setFinding(true);
    addEventListener("open-find", find); addEventListener("hashchange", hash); document.addEventListener("visibilitychange", focus); addEventListener("beforeunload", unload);
    return () => { removeEventListener("open-find", find); removeEventListener("hashchange", hash); document.removeEventListener("visibilitychange", focus); removeEventListener("beforeunload", unload); };
  }, [refresh]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && drawer && !finding) close();
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setFinding(true); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  if (!s) return <main style={{ padding: 32 }}>{failed ? <><p className="error">{failed}</p><button className="btn mt" onClick={() => location.reload()}>Reload</button></> : <p className="dim">Opening your record…</p>}</main>;
  const [screen, part, sub] = at.split("/");
  return (
    <Ctx value={{ s, open, close, run, setDirty: (d) => { dirty.current = d; }, roleId, setRoleId }}>
      <div id="app">
        <Rail at={screen === "setup" ? "career" : screen} onFind={() => { if (drawer) close(); setFinding(true); }} onMore={() => open({ t: "more" })} />
        <main id="view">{screen === "journal" ? <Journal lens={part} on={sub} /> : screen === "people" ? <People /> : screen === "guide" ? <Guide part={part} sub={sub} /> : screen === "portfolio" ? <Portfolio /> : screen === "deals" ? <Deals /> : screen === "dashboard" ? <Dashboard /> : screen === "resume" ? <Resume /> : screen === "promotion" ? <Promotion /> : screen === "changes" ? <Changes /> : screen === "setup" ? <Setup /> : <Career />}</main>
      </div>
      <Tip />
      <Drawer at={drawer} />
      {finding && <Find onClose={() => setFinding(false)} />}
      <div id="toast" role="status" className={toast ? "on" : ""}>{toast && <><span>{toast.text}</span>{toast.undo && <button onClick={() => run(toast.undo!, "Undone").catch((e: Error) => say(e.message))}>Undo</button>}</>}</div>
    </Ctx>
  );
}
