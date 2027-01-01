import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/** A chart is drawn at the exact width it has, so its text is never stretched. */
export function Chart({ height, label, children }: { height: number; label: string; children: (w: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => { const el = ref.current!, o = new ResizeObserver(() => setW(el.clientWidth)); setW(el.clientWidth); o.observe(el); return () => o.disconnect(); }, []);
  return <div ref={ref}>{w > 0 && <svg className="ch" width={w} height={height} role="group" aria-label={label}>{children(w)}</svg>}</div>;
}
export const press = (f: () => void) => ({ tabIndex: 0, role: "button", style: { cursor: "pointer" }, onClick: f, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } } });
