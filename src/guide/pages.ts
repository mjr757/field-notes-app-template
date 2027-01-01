import { SCREENS } from "../shell/Nav.tsx";

// Help text lives in docs/guide as plain Markdown, bundled into the private app.
const files = import.meta.glob("../../docs/guide/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const page = (file: string) => {
  const raw = files[`../../docs/guide/${file}.md`];
  if (!raw) throw new Error(`Missing guide page: docs/guide/${file}.md`);
  const [first, ...rest] = raw.trim().split("\n");
  return { title: first.replace(/^# /, ""), body: rest.join("\n").trim() };
};
export const HOW = SCREENS.map((s) => ({ id: s.id, label: s.label, path: `guide/how/${s.id}`, ...page(s.id) }));
export const STORED = { path: "guide/stored", ...page("stored") };
export const BEHIND = { path: "guide/behind", ...page("behind") };
export const PAGES = [...HOW, STORED, BEHIND];
