import type { ClipboardEvent } from "react";

/** Word, Google Docs and web pages carry their bullets in formatting that plain text loses. This puts a dash back on each one. */
export function fromHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html"), out: string[] = [];
  let line = "";
  const end = () => { const t = line.replace(/[\s\u00a0]+/g, " ").trim(); if (t && t !== "-") out.push(t); line = ""; };
  const walk = (n: Node) => {
    if (n.nodeType === 3) { line += n.textContent; return; }
    if (n.nodeType !== 1) return;
    const e = n as HTMLElement, tag = e.tagName, style = e.getAttribute("style") ?? "";
    if (["STYLE", "SCRIPT", "TITLE", "HEAD", "META"].includes(tag)) return;
    if (tag === "BR") { end(); return; }
    if (/mso-list:\s*ignore/i.test(style)) return; // Word's own bullet symbol
    const bullet = tag === "LI" || /mso-list:\s*l\d/i.test(style), block = bullet || /^(P|DIV|H[1-6]|TR|UL|OL|TABLE|SECTION|ARTICLE|HEADER)$/.test(tag);
    if (block && !(tag === "P" && /^-?\s*$/.test(line) && line)) end(); // Google Docs puts a paragraph inside each bullet
    if (bullet) line = "- ";
    n.childNodes.forEach(walk);
    if (tag === "TD") line += "\t"; if (block) end();
  };
  walk(doc.body); end();
  return out.join("\n");
}
/** Used only when there are bullets to rescue. Everything else pastes exactly as usual. */
export const pasted = (set: (text: string) => void) => (e: ClipboardEvent<HTMLTextAreaElement>) => {
  const html = e.clipboardData.getData("text/html");
  if (!/<li[\s>]|mso-list/i.test(html)) return;
  const t = fromHtml(html), box = e.currentTarget;
  if (!t) return;
  e.preventDefault(); set(box.value.slice(0, box.selectionStart) + t + box.value.slice(box.selectionEnd));
};
