import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import { LOG } from "../src/changes/log.ts";

test("the change log runs newest first, and every line is filled in", () => {
  expect(LOG.map((c) => c.date)).toEqual(LOG.map((c) => c.date).sort().reverse());
  for (const c of LOG) {
    expect(c.date).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(c.title && c.what).toBeTruthy();
    if (c.git !== undefined) expect(String(c.git)).toMatch(typeof c.git === "number" ? /^[1-9]\d*$/ : /^[0-9a-f]{7}$/);
  }
});

const git = (...a: string[]) => { try { return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
// What this branch changes compared with what's online. Nothing to check on main itself, or where there's no history to compare.
const base = git("merge-base", "origin/main", "HEAD");
const changed = base ? git("diff", "--name-only", base, "--", "src", "worker", "public", "supabase/migrations").split("\n").filter(Boolean) : [];
test.runIf(changed.length)("a change to the app adds its line to the change log", () =>
  expect(git("diff", base, "--", "src/changes/log.ts"), "add a line to src/changes/log.ts for this change").toMatch(/^\+ +\{ date: /m));
