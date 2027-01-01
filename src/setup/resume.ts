/** `whole` keeps a line as one bullet even when it lists results for several years. */
export interface DraftItem { text: string; number: string; keep: boolean; whole?: boolean }
export interface DraftRole { title: string; company: string; start: string; end: string | null; items: DraftItem[] }

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" "), NOW = /present|now|current|today/i;
const DATE = "(?:(?:[a-z]{3,9}\\.?\\s+)?(?:19|20)\\d{2}|\\d{1,2}\\/(?:19|20)\\d{2})";
const RANGE = new RegExp(`(${DATE})\\s*(?:to|-|–|—|until)\\s*(${DATE}|present|now|current|today)`, "i"), BULLET = /^(?:[-–—•*·▪■●○◦‣⁃∙➢➤►▸✓✔\u2010-\u2015\uf000-\uf0ff\ufffd]|o(?= [A-Z])|§(?= ))\s*/;
const STOP = "(?:to|a|an|at|with|in|and|or|for|of|the|on|by|from|per|using|into|across|over|within|while|that|exceeding|including|worth|was|were|is)";

function date(t: string, last: boolean) {
  if (NOW.test(t)) return null;
  const y = /(?:19|20)\d{2}/.exec(t)![0], n = /^(\d{1,2})\//.exec(t), m = n ? Number(n[1]) - 1 : MONTHS.findIndex((x) => t.toLowerCase().startsWith(x));
  const month = m >= 0 && m < 12 ? m : last ? 11 : 0;
  return `${y}-${String(month + 1).padStart(2, "0")}-${last ? String(new Date(Number(y), month + 1, 0).getDate()).padStart(2, "0") : "01"}`;
}
/** The first number worth leading with. Years are never treated as results. */
export function numberIn(t: string) {
  const change = /from (\$?[\d.,]+%?(?: [a-z]+)?) to (\$?[\d.,]+%?(?: [a-z]+)?)/i.exec(t);
  if (change) return `${change[1]} → ${change[2].replace(/[.,]$/, "")}`;
  const share = /\b(\d+) of (?:[\p{L}\u2019\x27]+ ){0,2}(\d+)\b/iu.exec(t);
  if (share) return `${share[1]} of ${share[2]}`;
  const re = new RegExp(`\\$[\\d.,]*\\d\\s?(?:[KMB]\\b|thousand\\b|million\\b|billion\\b)?\\+?|\\d[\\d,.]*%\\+?|\\d[\\d,]*\\+?(?: of \\d+|(?:[ -](?!${STOP}\\b)[a-z]+){1,2})|\\d[\\d,]*x\\b`, "gi");
  for (const [m] of t.matchAll(re)) if (!/^(?:19|20)\d{2}(?!\d)/.test(m)) return m.trim();
  return "";
}
export interface Draft { name: string; education: string; roles: DraftRole[]; unused: string[] }
const SECTION = /^(?:professional |work |career |relevant |technical |core |key |additional )*(education|skills?|competenc\w+|certifications?|licenses?|summary|profile|objective|about(?: me)?|experience|employment|history|projects?|awards?|honors?|volunteer\w*|interests?|languages?|tools?|technologies|publications?|references?)(?: (?:and|&) \w+| history| summary)*\s*:?$/i;
/** Words that only appear in job titles. They settle whether "A, B" is a title at a company or the other way round. */
const JOB = /\b(?:consultant|associate|manager|engineer|analyst|director|lead|leader|head|specialist|architect|developer|designer|administrator|coordinator|assistant|officer|president|vp|chief|representative|executive|advisor|adviser|accountant|intern|partner|founder|owner|supervisor|strategist|planner|technician|scientist|teacher|nurse|attorney|editor|writer|producer|recruiter|trainer|operator|agent|buyer|controller|auditor|banker|trader|fellow|principal)s?\b/i;
const PLACE = /^[A-Z][\w.' -]+,\s*(?:[A-Z]{2}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)$|^(?:remote|hybrid|on-?site)$/i;
const strip = (t: string) => t.replace(/^[\s,|()–—•·-]+|[\s,|()–—•·-]+$/g, "");
/**
 * Reads a pasted resume, whatever happened to its bullets on the way. Copying from Word or a PDF often drops them,
 * so any full line under a job counts as an achievement. Lines it can't place are returned, never silently dropped.
 */
export function readResume(text: string, today: string): Draft {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/[\t\u00a0]+/g, " ").trim()).filter((l) => /[\p{L}\p{N}]/u.test(l)), roles: DraftRole[] = [], unused: string[] = [], education: string[] = [];
  let section = "top", skip = -1, held: string[] = []; // held: short lines that may turn out to be the next job's company or title
  const parts = (t: string) => strip(t).split(/\s*[|,–—•·]\s*|\s+-\s+|\s+at\s+/).map(strip).filter((x) => x.length > 1);
  const dated = (n: number) => { const m = n < lines.length && !BULLET.test(lines[n]) && RANGE.exec(lines[n]); return m ? parts(lines[n].replace(m[0], "")).length : -1; };
  /** A short line just above some dates is the next job's title or company, not an achievement. */
  const isHeader = (n: number) => (lines[n].match(/[\p{L}\p{N}]+/gu) ?? []).length <= 9 && !/\.$/.test(lines[n]) && !/^(?:\w+ed|led|built|ran|won|grew|cut|drove|wrote|made|taught|brought|set|kept|sold)\b/i.test(lines[n]) && ([0, 1].includes(dated(n + 1)) || (dated(n + 2) === 0 && dated(n + 1) < 0 && !BULLET.test(lines[n + 1] ?? "")));
  const letGo = () => { unused.push(...held); held = []; };
  lines.forEach((l, n) => {
    if (n === skip) return;
    const m = RANGE.exec(l), marked = BULLET.test(l), role = roles.at(-1), heading = !marked && l.length < 45 && SECTION.exec(l);
    if (heading) { letGo(); section = /^(experience|employment|history)/i.test(heading[1]) ? "jobs" : /^education/i.test(heading[1]) ? "education" : "other"; return; }
    if (section === "education") return void education.push(l.replace(BULLET, ""));
    if (m && !marked && section !== "other") {
      // Title, company and dates can share one line, or sit on the line or two above.
      const own = parts(l.replace(m[0], "")), below = lines[n + 1] ?? "";
      // Company and dates first, with the title on the next line.
      const under = own.length > 0 && !own.some((x) => JOB.test(x)) && below && !BULLET.test(below) && dated(n + 1) < 0 && below.length < 90 && JOB.test(below) && !SECTION.test(below);
      const near = own.length > 1 || under ? [] : held.splice(-2), above = near.filter((x) => !PLACE.test(x)).flatMap(parts);
      unused.push(...near.filter((x) => PLACE.test(x))); letGo();
      let [title, company, ...extra] = under ? [below, ...own] : own.length > 1 ? own : own.length === 1 ? [own[0], ...(above.length ? above : [role?.company ?? ""])] : above;
      if (title && company && !JOB.test(title) && JOB.test(company)) [title, company] = [company, title];
      if (under) skip = n + 1;
      unused.push(...extra.filter((x) => x && !/^(?:remote|hybrid|on-?site)$/i.test(x)));
      roles.push({ title: title || "Job title", company: company || role?.company || "Company", start: date(m[1], false)!, end: date(m[2], true), items: [] }); section = "jobs"; return;
    }
    if (section === "other") { unused.push(l); return; }
    if (!role || (!marked && isHeader(n))) { held.push(l); return; }
    const t = l.replace(BULLET, ""), last = role.items.at(-1), add = (x: string) => role.items.push({ text: x, number: numberIn(x), keep: true });
    // A line that starts mid-sentence is the rest of the bullet above it.
    if (!marked && last && !held.length && (/^[a-z(&]/.test(t) || /(?:,|\b(?:and|the|to|of|for|with|a|in|by))$/i.test(last.text))) { last.text = `${last.text} ${t}`; last.number = numberIn(last.text); return; }
    if (marked) { letGo(); add(t); } else if (t.split(/\s+/).length >= 5 && !PLACE.test(t)) { letGo(); add(t); } else held.push(l);
  });
  letGo();
  // The first line is a name, unless it turned out to be part of a job.
  const top = unused.indexOf(lines[0] ?? ""), name = top >= 0 && lines[0].length < 40 && !/[@\d|]/.test(lines[0]) ? unused.splice(top, 1)[0] : "";
  const good = roles.filter((r) => r.start <= today && (!r.end || r.end >= r.start));
  return { name, education: education.join("\n").slice(0, 500), unused, roles: good.map((r) => ({ ...r, end: r.end && r.end > today ? null : r.end })).sort((a, b) => a.start.localeCompare(b.start)) };
}
/** A job already in the record: same company, and either the same title or the same starting month. */
export const sameJob = (r: DraftRole, l: { id: string; company: string; title: string; start_date: string }[]) => {
  const k = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return l.find((x) => k(x.company) === k(r.company) && (k(x.title) === k(r.title) || x.start_date.slice(0, 7) === r.start.slice(0, 7)))?.id;
};
