import { useState } from "react";
import { apiFile } from "../data.ts";
import type { Snapshot } from "./Page.tsx";

/** A phone or tablet. Printing from one is unreliable, and does nothing in an app opened from the home screen. */
const touch = () => matchMedia("(pointer: coarse)").matches;
/** iPads say they're Macs, but no Mac has a touch screen. */
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Hands the file over. False means the phone wants a fresh tap first, because making the file took too long. */
async function give(file: File) {
  if (apple() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name !== "AbortError") return false; } // AbortError: the owner closed the sheet
    return true;
  }
  const a = document.createElement("a"), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/** Save as PDF: a computer opens its print window, and a phone gets a finished file. */
export function usePdf(page: Snapshot, print: () => void) {
  const [made, setMade] = useState<{ key: string; file: File }>(), [busy, setBusy] = useState(false), [failed, setFailed] = useState({ key: "", text: "" });
  const key = JSON.stringify(page), ready = made?.key === key ? made.file : undefined; // any change to the page needs a new file
  const save = async () => {
    if (!touch()) return print();
    setFailed({ key: "", text: "" });
    if (ready) { if (!(await give(ready))) setFailed({ key, text: "Your phone wouldn't open the PDF. Try again." }); return; }
    setBusy(true);
    try {
      const file = new File([await apiFile("portfolio-pdf", page)], `${page.name ? `${page.name} ` : ""}Portfolio.pdf`, { type: "application/pdf" });
      setMade({ key, file }); await give(file);
    } catch (e) { setFailed({ key, text: (e as Error).message }); } finally { setBusy(false); }
  };
  return { save, busy, ready: Boolean(ready), error: failed.key === key ? failed.text : "" };
}
