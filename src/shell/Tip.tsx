import { useEffect, useRef } from "react";

/** One tooltip for anything with a data-tip. Shows on hover, and on keyboard focus. */
export function Tip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!, hover = matchMedia("(hover:hover)").matches;
    const hide = () => el.classList.remove("on");
    const show = (t: Element | null | undefined) => {
      if (!t) return hide();
      el.textContent = t.getAttribute("data-tip");
      const r = t.getBoundingClientRect(), x = Math.min(innerWidth - el.offsetWidth - 10, Math.max(10, r.left + r.width / 2 - el.offsetWidth / 2)), above = r.top - el.offsetHeight - 10;
      el.style.left = `${x}px`; el.style.top = `${r.height > 150 ? r.top + 10 : above < 6 ? r.bottom + 10 : above}px`; el.classList.add("on");
    };
    const over = (e: MouseEvent) => show((e.target as Element).closest?.("[data-tip]")), focus = (e: FocusEvent) => { const t = e.target as Element; show(t.matches?.(":focus-visible") ? t.closest("[data-tip]") : null); };
    if (hover) document.addEventListener("mouseover", over);
    document.addEventListener("focusin", focus); document.addEventListener("click", hide); addEventListener("scroll", hide, { passive: true });
    return () => { document.removeEventListener("mouseover", over); document.removeEventListener("focusin", focus); document.removeEventListener("click", hide); removeEventListener("scroll", hide); };
  }, []);
  return <div id="tip" ref={ref} aria-hidden="true" />;
}
