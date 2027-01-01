import { renderToStaticMarkup } from "react-dom/server";
import { ART, CSS, FONTS } from "../.site/share.ts";
import { PortfolioPage, type Snapshot } from "../src/portfolio/Page.tsx";

const inline = (text: string, files: Record<string, ArrayBuffer>, type: string) => Object.entries(files).reduce((t, [path, body]) => (t.includes(path) ? t.replaceAll(path, `data:${type};base64,${Buffer.from(body).toString("base64")}`) : t), text);

/** The whole page in one piece, fonts and pictures included, so the browser that prints it never has to sign in or fetch anything. */
export const sheet = (p: Snapshot) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Portfolio</title><style>${inline(CSS, FONTS, "font/woff2")}@media print{body{background:#fff}}${p.brief ? "" : "@page{margin:14mm}"}</style></head><body>${inline(renderToStaticMarkup(<PortfolioPage p={p} />), ART, "image/jpeg")}</body></html>`;

/** Prints the page to a PDF in Cloudflare's own browser. Phones can't be relied on to print a page themselves. */
export const pdf = (browser: BrowserRun, p: Snapshot) => browser.quickAction("pdf", {
  html: sheet(p), cacheTTL: 0, setJavaScriptEnabled: false, viewport: { width: 816, height: 1056 },
  gotoOptions: { waitUntil: "load" }, pdfOptions: { format: "letter", printBackground: true, preferCSSPageSize: true },
});
