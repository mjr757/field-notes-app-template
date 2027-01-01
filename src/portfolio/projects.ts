/** What you build on your own time. Replace these with your own. On the three-page form, each one's name and two lines can also be changed in the app (`projects` in words.ts). */
export const PROJECTS = [
  { key: "field-notes", title: "Field Notes", line: "A record of my career that builds my portfolio and resume.",
    heads: ["Why I use it", "What it does"],
    problem: "Good work is easy to forget by the time someone asks about it.",
    works: "Each win goes in while it’s fresh. The portfolio and resume are built from the same record.",
    who: "Built from the open source Field Notes app." },
  { key: "side-project", title: "Side Project", line: "One sentence on what it does and who it helps.",
    heads: ["The problem", "What makes it work"],
    problem: "What was slow, missing or annoying before you built it.",
    works: "The one decision that made the difference.",
    who: "What you did, and what others or your tools did." },
] as const;
export type ProjectKey = (typeof PROJECTS)[number]["key"];
export interface Project { key: ProjectKey; title: string; line: string; heads?: readonly [string, string]; problem: string; works: string; who: string }
export const KEYS = PROJECTS.map((p) => p.key) as [ProjectKey, ...ProjectKey[]];
/** A project in the owner's words, or as it was first written. A line that's been cleared is left off. */
export const worded = (p: Project, own?: readonly { key: ProjectKey; title: string; line: string; who: string }[]) => { const w = own?.find((x) => x.key === p.key); return { key: p.key, title: w?.title || p.title, line: w ? w.line : p.line, who: w ? w.who : p.who }; };
export const projects = (keys: readonly ProjectKey[]): Project[] => PROJECTS.filter((p) => keys.includes(p.key));
