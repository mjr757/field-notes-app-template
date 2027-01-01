import { z } from "zod";
import { KEYS } from "./projects.ts";

const said = (max: number) => z.string().trim().max(max).default("");
/** What the owner writes for the three-page portfolio. Everything else on it is worked out from their deals. */
export const Words = z.object({
  role: said(120), hook: said(160), about: said(700),
  /** The owner's quota result in one year, in percent. The dollar quota is worked out from it. */
  quota: z.object({ year: z.string().regex(/^(?:19|20)\d{2}$/, "Use a four-digit year."), percent: z.number().int().min(1, "Quota is a percent, such as 120.").max(2000) }).nullable().default(null),
  /** Two results for the first page. `extra` was one for the second, until the three worked-out numbers took its place. Older pages still show it. */
  claims: z.array(z.object({ big: said(12), label: said(90) })).max(2).default([]),
  extra: z.object({ big: said(12), head: said(60), text: said(160) }).nullable().default(null),
  values: z.array(z.object({ name: said(60), text: said(500) })).max(5).default([]),
  /** The owner's words for their own projects. One that hasn't been changed isn't here. */
  projects: z.array(z.object({ key: z.enum(KEYS), title: said(40), line: said(200), who: said(160) })).max(KEYS.length).default([]),
  /** About the year before the quota year, such as "my first year in sales". */
  before: said(80),
  /** A footnote for results after the quota year. An asterisk points to it. */
  note: said(240),
});
export type Words = z.infer<typeof Words>;
