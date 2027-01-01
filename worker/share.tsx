import { Client } from "pg";
import { renderToStaticMarkup } from "react-dom/server";
import { ART, CSS, FONTS } from "../.site/share.ts";
import { PortfolioPage, type Snapshot } from "../src/portfolio/Page.tsx";
import { hash } from "./token.ts";

// The public site. It has its own database login, which can do one thing: open a link that hasn't expired or been
// turned off. It can't read, list or change anything else, so a mistake here can't reach the private record.
interface Env { DB: Hyperdrive }

// no-transform keeps Cloudflare from adding its analytics script, which would report the secret address.
const HEADERS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "Cache-Control": "private, no-store, no-transform", "Strict-Transport-Security": "max-age=31536000",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
// Runs only on an open link. It counts a visit after two seconds on screen, so a link preview or a mail scanner isn't a visit.
const COUNT = `(()=>{const say=k=>fetch(location.pathname+"/"+k,{method:"POST",keepalive:true}).catch(()=>{});let t;const look=()=>{if(!t&&document.visibilityState==="visible")t=setTimeout(()=>say("open"),2000)};look();document.addEventListener("visibilitychange",look);addEventListener("beforeprint",()=>say("download"));document.getElementById("pdf").onclick=()=>print()})()`;
const withScript = (r: Response, nonce: string) => { r.headers.set("Content-Security-Policy", `${HEADERS["Content-Security-Policy"]}; script-src 'nonce-${nonce}'; connect-src 'self'`); return r; };
const page = (title: string, body: string, status: number) => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title><style>${CSS}</style></head><body>${body}</body></html>`, { status, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// The same answer for a wrong, expired or turned-off link, so nobody can learn which it was.
const gone = () => page("Page not available", '<div class="pf"><section class="b"><h2>This page isn\'t available</h2><p>The link may have expired. Ask the person who sent it for a new one.</p></section></div>', 404);
// The front door, for anyone who types the address itself. It says nothing about links, so it gives nothing away.
const home = () => page("Private pages", '<div class="pf"><section class="b"><h2>Private Pages</h2><p>Each page here opens with its own link.</p></section></div>', 200);

export default {
  async fetch(request, env, ctx) {
    const { pathname, protocol, hostname, host } = new URL(request.url);
    // One address, and always encrypted: a link is a secret.
    if ((protocol === "http:" && hostname !== "localhost") || hostname.startsWith("www.")) return new Response(null, { status: 301, headers: { ...HEADERS, Location: `https://${host.replace(/^www\./, "")}${pathname}` } });
    const note = request.method === "POST" ? /^\/([0-9a-f]{48})\/(open|download)$/.exec(pathname) : null;
    if (note) {
      const db = new Client({ connectionString: env.DB.connectionString });
      // This login only reads by default. Adding a visit is the one thing it may write.
      try { await db.connect(); await db.query("begin read write"); await db.query("select share.note_link($1, $2)", [await hash(note[1]), note[2]]); await db.query("commit"); } catch { console.error("counting a visit failed"); } finally { ctx.waitUntil(db.end().catch(() => {})); }
      return new Response(null, { status: 204, headers: HEADERS }); // the same answer whether or not the link is real
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Not found.", { status: 404, headers: HEADERS });
    if (pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: HEADERS });
    const font = Object.hasOwn(FONTS, pathname) ? FONTS[pathname] : undefined;
    if (font) return new Response(font, { headers: { ...HEADERS, "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" } });
    const art = Object.hasOwn(ART, pathname) ? ART[pathname] : undefined;
    if (art) return new Response(art, { headers: { ...HEADERS, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
    if (pathname === "/") return home();
    const token = /^\/([0-9a-f]{48})$/.exec(pathname)?.[1];
    if (!token) return gone();
    const db = new Client({ connectionString: env.DB.connectionString });
    try {
      await db.connect();
      const { rows: [r] } = await db.query<{ s: Snapshot | null }>("select share.open_link($1) as s", [await hash(token)]);
      if (!r?.s) return gone();
      const nonce = crypto.randomUUID(), first = r.s.name.split(" ")[0] || "The owner";
      return withScript(page(esc(r.s.name || "Portfolio"), renderToStaticMarkup(<><PortfolioPage p={r.s} /><footer className="pf keep"><button id="pdf" type="button">Save as PDF</button><p>{first} can see when this page is opened or saved, but not by whom.</p></footer><script nonce={nonce} dangerouslySetInnerHTML={{ __html: COUNT }} /></>), 200), nonce);
    } catch {
      console.error("share page failed"); // never log the address: it holds the secret
      return page("Try again", '<div class="pf"><section class="b"><h2>Something went wrong</h2><p>Please try again in a minute.</p></section></div>', 503);
    } finally {
      ctx.waitUntil(db.end().catch(() => {}));
    }
  },
} satisfies ExportedHandler<Env>;
