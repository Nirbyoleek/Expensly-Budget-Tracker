import { describe, expect, it } from "vitest";
import { billsByDay, upcomingBills } from "../upcoming";
import type { RecurringItem } from "../analytics";

const item = (over: Partial<RecurringItem>): RecurringItem => ({
  key: over.name?.toLowerCase() ?? "x", name: "X", category_id: "subs", subcategory_id: null, cadence: "monthly",
  amount: 19900, monthly: 19900, last: "2026-10-03", next: "2026-11-03", count: 3, variable: false, priceChange: null, dueSoon: false,
  ...over,
});

describe("upcoming bills", () => {
  const TODAY = "2026-10-22";

  it("lists each charge expected in the next 30 days, soonest first", () => {
    const list = upcomingBills([item({ name: "Netflix", next: "2026-11-03" }), item({ name: "Rent", category_id: "home", next: "2026-11-01", amount: 1500000 })], TODAY);
    expect(list.map((b) => [b.name, b.date])).toEqual([["Rent", "2026-11-01"], ["Netflix", "2026-11-03"]]);
  });

  it("repeats weekly charges and stops at the window's end", () => {
    const list = upcomingBills([item({ name: "Gym", cadence: "weekly", next: "2026-10-24" })], TODAY, 14);
    expect(list.map((b) => b.date)).toEqual(["2026-10-24", "2026-10-31"]);
  });

  it("keeps the day of the month through short months", () => {
    const list = upcomingBills([item({ name: "Cloud", next: "2027-01-31" })], "2027-01-20", 45);
    expect(list.map((b) => b.date)).toEqual(["2027-01-31", "2027-02-28"]);
  });

  it("puts a charge that hasn't shown up yet on today, marked late, then carries on", () => {
    const list = upcomingBills([item({ name: "Broadband", next: "2026-10-18" })], TODAY, 30);
    expect(list.map((b) => [b.date, b.late])).toEqual([["2026-10-22", true], ["2026-11-18", false]]);
  });

  it("leaves investments out", () => {
    expect(upcomingBills([item({ name: "SIP", category_id: "invest", next: "2026-10-25" })], TODAY)).toEqual([]);
  });

  it("totals each day", () => {
    const days = billsByDay(upcomingBills([item({ name: "A", next: "2026-10-25", amount: 100 }), item({ name: "B", next: "2026-10-25", amount: 250 })], TODAY));
    expect(days.get("2026-10-25")?.total).toBe(350);
  });
});
