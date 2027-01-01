import { APP_NAME } from "../brand.ts";
import { useEffect, useState } from "react";

export const SCREENS = [
  { id: "career", label: "Career", icon: "M3 6h15M3 14h15M7 6v8M13 6v8" },
  { id: "journal", label: "Journal", icon: "M5 3h12v15H5zM8 7h6M8 11h6" },
  { id: "people", label: "People", icon: "M7.500 9.500a3 3 0 100-6 3 3 0 000 6zM2.500 17.500c0-3 2-5 5-5s5 2 5 5M14 9.500a2.500 2.500 0 100-5M15 12.500c2.200.4 3.500 2.300 3.500 5" },
  { id: "portfolio", label: "Portfolio", icon: "M4 4h13v13H4zM4 9h13" },
  { id: "deals", label: "Deals", icon: "M3 6h8M7 11h10M5 16h7" },
  { id: "dashboard", label: "Dashboard", icon: "M4 17V10M10.500 17V4M17 17v-5" },
  { id: "resume", label: "Resume", icon: "M5 3h8l4 4v11H5zM8 11h6M8 14h6" },
  { id: "promotion", label: "Promotion", icon: "M10.500 18V4M5 9l5.500-5L16 9" },
  { id: "changes", label: "Change log", icon: "M10.500 6v5l3.500 2M3.500 10.500a7 7 0 107-7c-2.500 0-4.500 1.200-5.800 3M4 3v4h4" },
  { id: "guide", label: "Guide", icon: "M4 4h6v13H4zM11 4h6v13h-6z" },
] as const;

/** On a phone these move under More, so the bar stays at five buttons. */
export const LATER = ["people", "deals", "resume", "promotion", "changes"];

const Icon = ({ d }: { d: string }) => <svg width="21" height="21" viewBox="0 0 21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>;

const KEPT = "field-notes-menu"; // remembered on this device
export function Rail({ at, onFind, onMore }: { at: string; onFind: () => void; onMore: () => void }) {
  const [small, setSmall] = useState(() => { try { return localStorage.getItem(KEPT) === "small"; } catch { return false; } });
  useEffect(() => { document.body.classList.toggle("small-rail", small); try { localStorage.setItem(KEPT, small ? "small" : "open"); } catch { /* private browsing */ } }, [small]);
  const link = (x: (typeof SCREENS)[number]) => <a key={x.id} href={`#${x.id}`} className={LATER.includes(x.id) ? "later" : undefined} aria-current={at === x.id ? "page" : undefined} data-tip={small ? x.label : undefined}><Icon d={x.icon} /><span>{x.label}</span></a>;
  return <nav id="rail" aria-label="Main">
    <div className="mark"><img src="/icon.svg" width="30" height="30" alt="" /><span>{APP_NAME}</span></div>
    <button className="nb fold" onClick={() => setSmall(!small)} aria-expanded={!small} data-tip={small ? "Open the menu" : undefined}><Icon d={small ? "M8 4l6 6.500-6 6.500" : "M13 4l-6 6.500 6 6.500"} /><span>{small ? "Open menu" : "Collapse menu"}</span></button>
    {SCREENS.slice(0, -2).map(link)}
    <button className="nb more" aria-current={LATER.includes(at) ? "true" : undefined} onClick={onMore}><Icon d="M4 6h13M4 11h13M4 16h13" />More</button>
    <div className="foot"><button className="nb" onClick={onFind} data-tip={small ? "Find" : undefined}><Icon d="M9 3a6 6 0 100 12A6 6 0 009 3zM14 14l4 4" /><span>Find</span></button>{SCREENS.slice(-2).map(link)}</div>
  </nav>;
}

export const Help = ({ on }: { on: string }) => <a className="lk" style={{ color: "inherit", display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 500 }} href={`#guide/how/${on}`}>Help</a>;
