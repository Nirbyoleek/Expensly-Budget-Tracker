import { describe, expect, it } from "vitest";
import { moneyFlow } from "../moneyflow";
import { SYSTEM_CATEGORIES as cats } from "../categories";
import { tx } from "../../tests/fixtures";

const M = "2026-10-01";
const sum = (xs: { value: number }[]) => xs.reduce((a, b) => a + b.value, 0);

describe("money flow", () => {
  it("splits income into categories, investments and what's left, and both sides match", () => {
    const f = moneyFlow({ tx: [tx("2026-10-01", 100000, "income"), tx("2026-10-02", -20000, "home"), tx("2026-10-05", -5000, "food"), tx("2026-10-06", -10000, "invest")], cats, month: M });
    expect(f.sources.map((s) => s.id)).toEqual(["income"]);
    expect(f.targets.map((t) => [t.id, t.value])).toEqual([["home", 2000000], ["food", 500000], ["invest", 1000000], ["kept", 6500000]]);
    expect(sum(f.sources)).toBe(sum(f.targets));
    expect(f.total).toBe(10000000);
  });

  it("shows the gap as coming from savings when spending runs past income", () => {
    const f = moneyFlow({ tx: [tx("2026-10-01", 10000, "income"), tx("2026-10-02", -15000, "home")], cats, month: M });
    expect(f.sources.map((s) => [s.id, s.value])).toEqual([["income", 1000000], ["savings", 500000]]);
    expect(f.targets.some((t) => t.id === "kept")).toBe(false);
    expect(sum(f.sources)).toBe(sum(f.targets));
  });

  it("uses the income plan until salary shows up", () => {
    const f = moneyFlow({ tx: [tx("2026-10-02", -1000, "food")], cats, month: M, plannedIncome: 5000000 });
    expect(f.planned).toBe(true);
    expect(f.sources[0]).toMatchObject({ label: "Planned income", value: 5000000 });
  });

  it("groups the smaller categories as Other and takes refunds off", () => {
    const rows = [tx("2026-10-01", 100000, "income"), tx("2026-10-02", -900, "food"), tx("2026-10-03", 400, "food"), tx("2026-10-04", -300, "shop"), tx("2026-10-04", -200, "fun"), tx("2026-09-30", -99999, "home")];
    const f = moneyFlow({ tx: rows, cats, month: M, maxCategories: 2 });
    expect(f.targets.slice(0, 3).map((t) => [t.id, t.value])).toEqual([["food", 50000], ["shop", 30000], ["other", 20000]]);
    expect(f.spent).toBe(100000);
  });
});
