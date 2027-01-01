import type { Client } from "pg";
import { describe, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { Env } from "../worker/env.ts";
import { dayToAsk, isHoliday, letter, localTime, remind } from "../worker/remind.ts";

describe("which day the 5am email asks about", () => {
  test.each([
    ["Tuesday asks about Monday", "2027-01-12", [], "2027-01-11"], ["Monday asks about Friday", "2027-01-11", [], "2027-01-08"],
    ["Saturday", "2027-01-09", [], null], ["Sunday", "2027-01-10", [], null],
    ["a holiday", "2027-01-01", [], null], ["the morning after a holiday", "2027-09-07", [], null],
    ["during time off", "2027-03-10", [["2027-03-08", "2027-03-12"]], null], ["the morning after time off", "2027-03-15", [["2027-03-08", "2027-03-12"]], null],
    ["the second morning back", "2027-03-16", [["2027-03-08", "2027-03-12"]], "2027-03-15"], ["time off starting today", "2027-03-08", [["2027-03-08", "2027-03-12"]], null],
  ] as [string, string, [string, string][], string | null][])("%s", (_, today, off, want) => expect(dayToAsk(today, off.map(([start_date, end_date]) => ({ start_date, end_date })))).toBe(want));
  test.each([
    ["Wednesday asks about Monday when you don't work Tuesdays", "2027-01-13", [1, 3, 5], "2027-01-11"], ["a day you don't work", "2027-01-12", [1, 3, 5], null],
    ["Sunday asks about Saturday when you work both", "2027-01-10", [0, 6], "2027-01-09"], ["one day a week", "2027-01-12", [2], "2027-01-05"],
  ] as [string, string, number[], string | null][])("%s", (_, today, days, want) => expect(dayToAsk(today, [], days)).toBe(want));
  test("US holidays in 2027, with weekend ones moved", () => {
    const l: string[] = []; for (let d = new Date("2027-01-01T12:00:00Z"); d.getUTCFullYear() === 2027; d.setUTCDate(d.getUTCDate() + 1)) { const s = d.toISOString().slice(0, 10); if (isHoliday(s)) l.push(s); }
    expect(l).toEqual(["2027-01-01", "2027-01-18", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-11-26", "2027-12-24", "2027-12-31"]);
  });
});
describe("sending", () => {
  const zone = "America/Chicago", summer = new Date("2027-07-13T10:00:00Z"), winter = new Date("2027-01-12T11:00:00Z");
  test("5am is a different UTC hour in summer and winter", () => {
    expect([localTime(summer, zone), localTime(winter, zone)]).toEqual([{ today: "2027-07-13", hour: 5 }, { today: "2027-01-12", hour: 5 }]);
    expect([localTime(new Date("2027-07-13T11:00:00Z"), zone).hour, localTime(new Date("2027-01-12T10:00:00Z"), zone).hour]).toEqual([6, 4]);
  });
  const db = (row: object | undefined, changed: boolean, off: object[] = []) => { const saved: unknown[] = []; return { saved, c: { query: async (q: string, v: unknown[]) => { if (q.includes("insert into private.reminder")) saved.push(v); return { rows: q.includes("changed_since") ? [{ yes: changed }] : q.includes("time_off") ? off : row ? [row] : [] }; } } as unknown as Client }; };
  const go = (d: ReturnType<typeof db>, now = winter, send = vi.fn(async () => {})) => remind(d.c, { TIME_ZONE: zone } as Env, now, send).then((r) => [r, send.mock.calls.length]);
  test("sends once when nothing changed", async () => { const d = db(undefined, false); expect(await go(d)).toEqual(["sent", 1]); expect(d.saved).toEqual([["2027-01-12", null]]); });
  test.each([["something changed", undefined, true, "up to date"], ["it's off", { enabled: false, sent: false }, false, "off"], ["it already went out", { enabled: true, sent: true }, false, "already sent"]] as const)("says nothing when %s", async (_, row, changed, want) => expect(await go(db(row, changed))).toEqual([want, 0]));
  test("uses the days you saved", async () => expect(await go(db({ enabled: true, days: [1, 3], sent: false }, false))).toEqual(["a day off", 0])); // a Tuesday
  test("says nothing at any other hour", async () => expect(await go(db(undefined, false), summer.getTime() ? new Date("2027-07-13T11:00:00Z") : winter)).toEqual(["not 5am", 0]));
  test("a failure is recorded, and not as sent", async () => { const d = db(undefined, false); await expect(go(d, winter, vi.fn(async () => { throw new Error("no route"); }))).rejects.toThrow("no route"); expect(d.saved).toEqual([[null, "no route"]]); });
  test("the email holds a date and a link, nothing else", () => { const m = letter("a@example.com", "2027-01-11", "reminders@example.com", "https://notes.example.com"); expect(m).toContain("Subject: Nothing in Field Notes for Monday, January 11\r\n"); expect(m).toContain("https://notes.example.com/#journal"); expect(m.split("\r\n\r\n")[0]).not.toContain("\n\n"); });
  test("the schedule in the code is the one written in the settings", () => { const cron = /const REMIND = "([^"]+)"/.exec(readFileSync("worker/index.ts", "utf8"))![1]; expect(readFileSync("wrangler.jsonc", "utf8")).toContain(`"${cron}"`); });
});
