import { describe, expect, test } from "vitest";
import type { Deal, Past, Stage } from "../src/data.ts";
import { allWins, amount, askNow, averageName, averageSize, band, bandName, byReason, byYear, closedDeals, povResults, povSays, NO_REASON, customers, full, groupOf, numbers, povDays, range, reached, readPast, readRows, rounded, standing, STAGES, suggested, usd, withCommas, monthsInto, monthSpan, sizeSteps, inMonths, startOf, leafName, leaves, leafYears, lookalike, winRate } from "../src/deals/logic.ts";

const deal = (name: string, size: number, ...steps: [Stage, string][]): Deal => ({ id: name, name, product: "", size, type: "new_logo", years: null, annual: null, uplift: null, start: null, outcome: steps.at(-1)![0] === "won" ? "won" : steps.at(-1)![0] === "lost" ? "lost" : "open", learned: null, ask_again_on: null, went_quiet: false, lost_reason: null, updated_at: "", steps: steps.map(([stage, on]) => ({ stage, on })) });
const D = [
  deal("Bank", 420000, ["first_meeting", "2026-01-14"], ["demo", "2026-01-27"], ["pov_start", "2026-02-24"], ["won", "2026-04-09"]),
  deal("Old", 100000, ["first_meeting", "2025-11-01"], ["won", "2025-12-31"]),
  deal("Imported", 210000, ["won", "2026-06-30"]),
  deal("Lost", 90000, ["demo", "2026-07-01"], ["lost", "2026-08-01"]),
  deal("Hotel group", 250000, ["first_meeting", "2026-12-01"]),
];
describe("dashboard numbers", () => {
  test("the year counts only what closed in it", () => {
    const n = numbers(D, 2026, "Year", 1800000, "2026-12-22");
    expect([n.total, n.goal, n.won.length, n.closed.length, n.open.length]).toEqual([630000, 1800000, 2, 3, 1]);
    expect(n.average).toBe(85); // the imported deal has one step, so it can't distort the average
    expect(n.spent.reduce((a, b) => a + b, 0)).toBe(85); // the parts always add up to the average
  });
  test("quarters split cleanly and use a quarter of the target", () => {
    const q = (["Q1", "Q2", "Q3", "Q4"] as const).map((p) => numbers(D, 2026, p, 1800000, "2026-12-22"));
    expect(q.map((x) => x.total)).toEqual([0, 630000, 0, 0]); expect(q[1].goal).toBe(450000);
    expect(q.map((x) => x.open.length)).toEqual([0, 0, 0, 1]); // open deals belong to the current period
    expect(range(2026, "Q2")).toEqual({ from: "2026-04-01", to: "2026-06-30" });
  });
  test("all years together count every deal once", () => { const n = numbers(D, null, "Year", null, "2026-12-22"); expect([n.from, n.total, n.goal, n.won.length, n.closed.length, n.open.length]).toEqual(["2025-01-01", 730000, null, 3, 4, 1]); });
  test("no deals, no target", () => { const n = numbers([], 2026, "Year", null, "2026-12-22"); expect([n.total, n.goal, n.average]).toEqual([0, null, null]); });
  test("an amount is typed in full, and never guessed at", () => {
    expect(["", "4182", "418250", "$1,168,147", "1.2M", "420K"].map(withCommas)).toEqual(["", "4,182", "418,250", "1,168,147", "1.2M", "420K"]);
    expect(["418,250", "1.2M", "420K", "418,250.50", ""].map(amount)).toEqual([418250, 0, 0, 0, 0]);
    expect([full(418250), usd(999600)]).toEqual(["$418,250", "$1.00M"]);
  });
  test("money", () => { expect([usd(1640000), usd(420000), usd(950), rounded(418250), rounded(9500)]).toEqual(["$1.64M", "$420K", "$950", 420000, 9500]); });
});
test("a deal's result is its stage", () => { expect([...D, deal("Trial", 1, ["demo", "2026-01-01"], ["pov_start", "2026-02-01"]), deal("Review", 1, ["technical_validation", "2026-02-01"])].map(standing)).toEqual(["Closed won", "Closed won", "Closed won", "Closed lost", "Discovery and demo", "POV or workshop", "Technical validation complete"]); });
describe("how deals move", () => {
  const P = [
    deal("Through", 300000, ["first_meeting", "2026-01-01"], ["demo", "2026-01-11"], ["pov_start", "2026-01-21"], ["pov_end", "2026-02-10"], ["technical_validation", "2026-02-12"], ["won", "2026-03-04"]),
    deal("Validated, lost", 200000, ["demo", "2026-02-01"], ["pov_start", "2026-02-11"], ["pov_end", "2026-02-21"], ["technical_validation", "2026-02-22"], ["lost", "2026-03-20"]),
    deal("Validated, open", 100000, ["demo", "2026-10-01"], ["pov_start", "2026-10-11"], ["pov_end", "2026-10-21"], ["technical_validation", "2026-10-22"], ["workshop", "2026-11-01"]),
    deal("Stopped", 90000, ["demo", "2026-05-01"], ["lost", "2026-05-20"]),
    deal("Waiting", 80000, ["first_meeting", "2026-11-01"], ["demo", "2026-12-01"]),
    deal("Renewal", 70000, ["demo", "2026-06-01"], ["won", "2026-06-11"]),
  ], n = numbers(P, 2026, "Year", null, "2026-12-22"), names = (k: typeof n.demo) => [k.yes, k.waiting, k.no].map((l) => l.map((d) => d.name));
  test("a deal still waiting after its demo isn't counted either way", () => expect(names(n.demo)).toEqual([["Through", "Validated, lost", "Renewal", "Validated, open"], ["Waiting"], ["Stopped"]]));
  test("technical validation isn't a win or a loss", () => expect(names(n.pov)).toEqual([["Through"], ["Validated, open"], ["Validated, lost"]]));
  test("a deal stays in technical validation until it closes", () => { expect(reached(P[2].steps)).toBe(2); expect(reached(P[0].steps.slice(0, 5))).toBe(2); expect(reached(P[1].steps)).toBe(3); });
  test("time is split by stage", () => { const one = numbers([P[0]], 2026, "Year", null, "2026-12-22"); expect([one.average, one.spent]).toEqual([62, [20, 22, 20]]); });
  test("POV length needs a start and a finish", () => expect(n.finished.map(povDays)).toEqual([20, 10, 10]));
  test("every step has a stage", () => expect(STAGES.map(([k]) => groupOf(k))).toEqual([0, 0, 1, 1, 1, 1, 2, 3, 3]));
});
describe("have you heard from them?", () => {
  const d = deal("Quiet", 1, ["first_meeting", "2026-10-20"], ["demo", "2026-11-01"]);
  test("asks four weeks after the demo, not before", () => expect([askNow(d, "2026-11-28"), askNow(d, "2026-11-29")]).toEqual([false, true]));
  test("an answer moves the date", () => expect([askNow({ ...d, ask_again_on: "2026-12-27" }, "2026-12-26"), askNow({ ...d, ask_again_on: "2026-12-27" }, "2026-12-27")]).toEqual([false, true]));
  test("never for a deal that moved on, closed or had no demo", () => {
    for (const x of [deal("a", 1, ["demo", "2026-01-01"], ["workshop", "2026-02-01"]), deal("b", 1, ["demo", "2026-01-01"], ["lost", "2026-02-01"]), deal("c", 1, ["first_meeting", "2026-01-01"])]) expect(askNow(x, "2026-12-26")).toBe(false);
  });
});
describe("journal suggestions", () => {
  const d = deal("The hotel group", 1, ["demo", "2026-01-01"]);
  test.each([["The hotel group signed today", "won"], ["The hotel group finished its POV", "pov_end"], ["Started the POV with the hotel group", "pov_start"], ["The hotel group completed technical validation", "technical_validation"], ["Technical validation is not done at the hotel group", null], ["hotel group finished its trial", "pov_end"], ["Trial kicked off with the hotel group", "pov_start"], ["The hotel group has not signed yet", null], ["Hotel group signed off on the plan", null], ["The hotel group will sign tomorrow", null], ["If the hotel group signed, great", null], ["Someone else signed. Saw the hotel group.", null], ["Motel hotel groups signed", null]])("%s", (t, s) => expect(suggested(t, d)).toBe(s));
  test("closed deals never get suggestions", () => expect(suggested("Bank signed", D[0])).toBeNull());
});
describe("bringing a file", () => {
  test("keeps five columns and exact amounts, and names what was dropped", () => {
    const r = readRows('Account Name,Contact,Amount,Stage,Close Date,Notes,Product\n"Stone, Inc.",J,"$212,400",Closed Won,2026-06-16,x,Product A\nFern,T,1.2M,Trial,12/4/26,y\nBad,,,,nope,\nLater,,50000,,2027-01-01,', "2026-12-22")!;
    expect(r.dropped).toEqual(["Contact", "Notes"]);
    expect(r.rows[0].product).toBe("Product A");
    expect(r.rows.map((x) => [x.was, x.size, x.stage, x.on, x.problem])).toEqual([["Stone, Inc.", 212400, "won", "2026-06-16", ""], ["Fern", 1200000, "pov_start", "2026-12-04", ""], ["Bad", 0, "first_meeting", null, "No date I can read"], ["Later", 50000, "first_meeting", "2027-01-01", "The date is in the future"]]);
  });
  test("refuses text without headings", () => { expect(readRows("hello", "2026-12-22")).toBeNull(); expect(readRows("a,b\n1,2", "2026-12-22")).toBeNull(); });
});
describe("past deals", () => {
  const want = [{ name: "The trucking company", size: 1200000, on: null, product: "Product A", unread: "" }, { name: "The snack maker", size: 420000, on: null, product: "Product B", unread: "" }];
  test.each([
    ["typed, with commas in the amount", "The trucking company, $1,200,000, Product A\nThe snack maker, 420,000, Product B"],
    ["typed, short amounts", "The trucking company, 1.2M, Product A\r\n\r\nThe snack maker, $420K, Product B\r\n"],
    ["pasted from a spreadsheet", "The trucking company\t$1,200,000\tProduct A\nThe snack maker\t$420,000\tProduct B"],
    ["headings in another order", "Product\tCustomer Name\tDeal Size\nProduct A\tThe trucking company\t1200000\nProduct B\tThe snack maker\t420000"],
    ["a CSV file", 'Customer,Size,Product\n"The trucking company","$1,200,000",Product A\nThe snack maker,"$420,000",Product B'],
  ])("%s", (_, t) => expect(readPast(t)).toEqual(want));
  test("a missing product or size is left for you to fix", () => expect(readPast("Stone, 90K\nFern")).toEqual([{ name: "Stone", size: 90000, on: null, product: "", unread: "" }, { name: "Fern", size: null, on: null, product: "", unread: "" }]));
  test("nothing pasted", () => expect(readPast("  \n")).toEqual([]));
  test.each([
    ["your own template", 'Customer,NACV,Close date,Product\nStone,420000,2024-03-29,\nFern,"$1,200,000",11/15/2023,Product A'],
    ["no product column, dates written out", 'Close Date\tCustomer Name\tNACV\nMar 29, 2024\tStone\t$420,000\n15-Nov-23\tFern\t1.2M'],
    ["typed without headings", "Stone, $420,000, 3/29/2024\nFern, 1.2M, 11/15/23"],
  ])("close dates: %s", (_, t) => expect(readPast(t).map((r) => [r.name, r.size, r.on])).toEqual([["Stone", 420000, "2024-03-29"], ["Fern", 1200000, "2023-11-15"]]));
  test("a date after the product, or one that makes no sense", () => {
    expect(readPast("Stone, 90K, Product A, 2024-03-29")[0]).toEqual({ name: "Stone", size: 90000, on: "2024-03-29", product: "Product A", unread: "" });
    expect(readPast("Customer,NACV,Close date\nStone,90K,Q3 2024\nFern,90K,Foo 3, 2024").map((r) => [r.on, r.unread])).toEqual([[null, "Q3 2024"], [null, "Foo 3"]]);
  });
  test("a deal worth $0 is told apart from a blank one", () => expect(readPast("Customer,NACV,Close date\nStone,$0.00,2024-03-29\nFern,,2024-03-29").map((r) => r.size)).toEqual([0, null]));
  const past = (id: string, size: number, on: string | null): Past => ({ id, name: id, product: "", size, on, learned: null, pov: null, type: null, years: null, annual: null, uplift: null, updated_at: "" }), B = [past("a", 300000, "2026-02-01"), past("b", 500000, "2024-03-29"), past("c", 900000, null)];
  test("they add to a period's total and never to how deals move", () => {
    const n = numbers(D, 2026, "Year", null, "2026-12-22", B), plain = numbers(D, 2026, "Year", null, "2026-12-22");
    expect(n.total).toBe(plain.total + 300000); expect(n.signed.map((x) => x.d.id)).toEqual(["a", "Bank", "Imported"]);
    expect([n.won, n.closed, n.average, n.demo, n.pov]).toEqual([plain.won, plain.closed, plain.average, plain.demo, plain.pov]);
    expect(numbers(D, 2026, "Q2", null, "2026-12-22", B).past).toEqual([]);
  });
  test("size bands are $100K wide up to $1M, and rounding never leaves one", () => {
    expect([3000, 99999, 100000, 199999, 990000, 1000000, 1890000].map(band)).toEqual([0, 0, 1, 1, 9, 10, 10]);
    expect([0, 1, 10].map(bandName)).toEqual(["Under $100K", "$100K to $199K", "$1M and up"]);
    expect([95002, 99999, 100000, 397360, 1168147].map(rounded)).toEqual([90000, 90000, 100000, 390000, 1170000]);
  });
  test("wins are grouped by customer, whatever the capitals", () => expect(customers(allWins([], [past("Stone", 100000, "2024-01-05"), past("stone", 200000, "2025-01-05"), past("Fern", 250000, "2024-02-01")])).map((c) => [c.name, c.total, c.wins.length])).toEqual([["stone", 300000, 2], ["Fern", 250000, 1]]));
  test("year by year, newest first, and undated ones belong to no year", () => expect(byYear(D, B)).toEqual([{ year: 2026, total: 930000, wins: 3 }, { year: 2025, total: 100000, wins: 1 }, { year: 2024, total: 500000, wins: 1 }]));
});

describe("deal length", () => {
  const [bank, , imported, , hotel] = D;
  test("a deal starts at its start date, or its first step", () => {
    expect([bank, imported, hotel].map(startOf)).toEqual(["2026-01-14", null, "2026-12-01"]);
    expect([startOf({ ...bank, start: "2026-01-02" }), startOf({ ...imported, start: "2026-01-02" })]).toEqual(["2026-01-02", "2026-01-02"]);
  });
  test("an earlier start makes the average longer, and the stages still add up to it", () => {
    const n = numbers([{ ...bank, start: "2026-01-04" }], 2026, "Year", null, "2026-12-22"), was = numbers([bank], 2026, "Year", null, "2026-12-22");
    expect(n.average).toBe(was.average! + 10); expect(n.spent[0]).toBe(was.spent[0] + 10); expect(n.spent.reduce((a, b) => a + b, 0)).toBe(n.average);
  });
  test("months read naturally", () => expect([0, 30, 61, 100].map(inMonths)).toEqual(["0 months", "1 month", "2 months", "3.3 months"]));
  test("a start date comes in from a file, and one after the step is dropped", () => {
    expect(readRows("Customer,Amount,Start Date,Close Date\nStone,90K,2026-01-05,2026-03-29\nFern,90K,2026-04-05,2026-03-29", "2026-12-22")!.rows.map((r) => [r.start, r.on])).toEqual([["2026-01-05", "2026-03-29"], [null, "2026-03-29"]]);
  });
});

describe("deal size and timing", () => {
  test("a date sits part way through its month", () => { expect(monthsInto("2025-11-01", "2026-01-01")).toBe(2); const v = monthsInto("2026-01-01", "2026-01-31"); expect(v > 0.9 && v < 1).toBe(true); });
  test("a year or quarter shows whole, and longer is trimmed to its deals", () => {
    expect(monthSpan("2026-01-01", "2026-12-31", ["2026-06-02"])).toEqual({ first: "2026-01-01", months: 12 });
    expect(monthSpan("2026-04-01", "2026-06-30", [])).toEqual({ first: "2026-04-01", months: 3 });
    expect(monthSpan("2000-01-01", "2099-12-31", ["2026-07-15", "2024-03-29"])).toEqual({ first: "2024-03-01", months: 29 });
  });
  test("steps stay at $50K until a deal reaches $2.5M", () => { expect(sizeSteps([420000])).toEqual({ step: 5e4, rows: 9, row: 36 }); expect(sizeSteps([1890000])).toEqual({ step: 5e4, rows: 38, row: 16 }); expect(sizeSteps([2500000]).step).toBe(1e5); expect(sizeSteps([]).step).toBe(5e4); });
});

test("the deal dropdown groups by the job each deal belongs to, then the year it closed", () => {
  const role = (id: string, company: string) => ({ id, company, title: "T", start_date: "2020-01-01", end_date: null, summary: null, scope: null, grew: null, updated_at: "" }), past = (id: string, name: string, on: string | null, product = "") => ({ id, name, product, size: 1, on, learned: null, pov: null, type: null, years: null, annual: null, uplift: null, updated_at: "" });
  const l = leaves({ roles: [role("new", "Newco"), role("old", "Oldco")], deal_roles: { a: "new", b: "old", c: "new", d: "new", e: "new" }, deals: [], lost: [], past: [past("a", "Zeta", "2025-02-01", "Widget"), past("b", "Alpha", "2024-02-01"), past("c", "Beta", "2025-03-01"), past("d", "Beta", "2025-06-01"), past("e", "Beta", null)] }, "2026-01-05");
  expect(l.map((d) => d.id)).toEqual(["b", "d", "c", "e", "a"]);
  expect(l.map((d) => d.company)).toEqual(["Oldco", "Newco", "Newco", "Newco", "Newco"]);
  expect(leafYears(l)).toEqual(["2025", "2024", "No close date"]);
  expect(leafName(l[4])).toBe("Zeta | Widget"); expect(leafName(l[0])).toBe("Alpha");
  expect(l.filter((d) => lookalike(d, l)).map((d) => d.id)).toEqual(["d", "c"]);
});

describe("closed deals and losses", () => {
  const loss = (id: string, on: string, lost_reason: string | null) => ({ id, name: id, product: "", on, lost_reason, learned: null, pov: null, updated_at: "" }), won = { id: "w", name: "Won", product: "", size: 5, on: "2026-03-01", learned: null, pov: null, type: null, years: null, annual: null, uplift: null, updated_at: "" };
  const s = { deals: [deal("open", 1, ["demo", "2026-02-01"]), deal("tracked", 90000, ["demo", "2026-02-01"], ["lost", "2026-05-01"])], past: [won, { ...won, id: "undated", on: null }], lost: [loss("a", "2026-01-05", "Unknown"), loss("b", "2026-02-05", "Budget or price"), loss("c", "2026-04-05", "Budget or price"), loss("old", "2025-04-05", "Unknown")] };
  const list = closedDeals(s, "2026-01-01", "2026-12-31");
  test("open, undated and other years are left out", () => expect(list.map((d) => d.id)).toEqual(["a", "b", "w", "c", "tracked"]));
  test("no contract value comes along", () => expect(JSON.stringify(list)).not.toMatch(/size|90000/));
  test("reasons go most common first, then unknown, then missing, newest loss first", () => expect(byReason(list).map(([r, l]) => [r, l.map((d) => d.id)])).toEqual([["Budget or price", ["c", "b"]], ["Unknown", ["a"]], [NO_REASON, ["tracked"]]]));
  test("a lost deal has no size in the dropdown on People", () => expect(leaves({ ...s, roles: [], deal_roles: {} }, "2026-12-22").filter((d) => d.size === null).map((d) => d.id).sort()).toEqual(["a", "b", "c", "old", "tracked"]));
});

describe("POV success", () => {
  const past = (id: string, on: string, pov: boolean | null) => ({ id, name: id, product: "", size: 1, on, learned: null, pov, type: null, years: null, annual: null, uplift: null, updated_at: "" }), loss = (id: string, on: string, pov: boolean | null) => ({ id, name: id, product: "", on, lost_reason: null, learned: null, pov, updated_at: "" });
  const s = { deals: [deal("tracked win", 1, ["pov_start", "2026-02-01"], ["won", "2026-05-01"]), deal("no POV", 1, ["demo", "2026-02-01"], ["won", "2026-05-02"]), deal("open POV", 1, ["pov_start", "2026-02-01"])], past: [past("win", "2026-01-05", true), past("plain", "2026-01-06", false), past("unsaid", "2026-01-07", null), past("early", "2025-01-05", true)], lost: [loss("loss", "2026-03-01", true), loss("no POV loss", "2026-03-02", false)] };
  const ids = (l: { id: string }[]) => l.map((d) => d.id), year = povResults(s, "2026-01-01", "2026-12-31");
  test("only a closed deal with a POV counts, by how it closed", () => { expect(ids(year.won)).toEqual(["tracked win", "win"]); expect(ids(year.lost)).toEqual(["loss"]); expect(year.unsaid).toBe(1); });
  test("nothing before 2026 counts, because those years have no losses recorded", () => { expect(ids(povResults(s, "0000", "9999").won)).toEqual(["tracked win", "win"]); expect(povResults(s, "2025-01-01", "2025-12-31")).toEqual({ won: [], lost: [], unsaid: 0 }); expect(povSays(true, "2025-01-05", true)).toBe(" It had a POV."); expect(povSays(true, "2026-01-05", true)).toMatch(/POV success/); });
  test("a quarter with no losses still counts", () => expect(ids(povResults(s, "2026-01-01", "2026-01-31").won)).toEqual(["win"]));
});
describe("win rate", () => {
  const past = (id: string, on: string | null) => ({ id, name: id, product: "", size: 1, on, learned: null, pov: null, type: null, years: null, annual: null, uplift: null, updated_at: "" }), loss = (id: string, on: string) => ({ id, name: id, product: "", on, lost_reason: null, learned: null, pov: null, updated_at: "" });
  const s = { deals: [deal("won", 1, ["won", "2026-05-01"]), deal("lost", 1, ["lost", "2026-05-02"]), deal("open", 1, ["demo", "2026-05-03"])], past: [past("a", "2026-03-26"), past("b", "2026-08-01"), past("old", "2025-08-01"), past("undated", null)], lost: [loss("c", "2026-01-05")] };
  test("past and tracked deals count alike, and open or undated ones don't", () => expect(winRate(s, "2026-01-01", "2026-12-31")).toEqual({ won: 3, closed: 5 }));
  test("a quarter counts only what closed in it", () => expect(winRate(s, "2026-01-01", "2026-03-31")).toEqual({ won: 1, closed: 2 }));
  test("years with no losses recorded have no win rate, and don't lift the one for all years", () => { expect(winRate(s, "2025-01-01", "2025-12-31")).toEqual({ won: 0, closed: 0 }); expect(winRate(s, "2000-01-01", "2026-12-31")).toEqual({ won: 3, closed: 5 }); });
});
test("average deal size leaves out renewals and wins with no amount, but keeps a past win with no type", () => {
  const w = (size: number, type: Deal["type"] | null) => ({ size, type }), some = [w(100, "new_logo"), w(0, "new_logo"), w(300, null), w(500, "expansion"), w(4, "renewal")];
  expect(averageSize(some)).toBe(300); expect(averageSize([])).toBe(0); expect(averageSize([w(4, "renewal")])).toBe(0);
  expect(averageName(some)).toBe("Average deal size without renewals"); expect(averageName([w(1, null)])).toBe("Average deal size");
});
