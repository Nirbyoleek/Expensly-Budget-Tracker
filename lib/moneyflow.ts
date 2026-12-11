import { incomeOf, inMonth, spentByCategory } from "./finance";
import type { Category, Transaction } from "./types";

export type FlowNode = { id: string; label: string; value: number; color: string };

/**
 * Where a month's money went, as the two sides of a flow chart (all values in paise).
 * Left: what paid for the month (income, plus "From savings" when spending ran past it).
 * Right: the biggest spend categories, everything else as "Other", money invested, and what's left.
 * Both sides always add up to the same total.
 */
export type MoneyFlow = {
  sources: FlowNode[];
  targets: FlowNode[];
  total: number;
  income: number;
  spent: number;
  invested: number;
  /** Income was taken from the income plan because none has shown up in statements yet. */
  planned: boolean;
};

export const FLOW_COLORS = { income: "#3DDC97", savings: "#F5B03A", invested: "#7D8EFF", kept: "#13805A", other: "#8A93A8" } as const;

export function moneyFlow(args: { tx: Transaction[]; cats: Category[]; month: string; plannedIncome?: number; maxCategories?: number }): MoneyFlow {
  const { cats, month } = args;
  const max = args.maxCategories ?? 6;
  const rows = inMonth(args.tx, month);
  const actual = incomeOf(rows);
  const planned = actual === 0 && (args.plannedIncome ?? 0) > 0;
  const income = planned ? args.plannedIncome! : actual;
  const byCat = spentByCategory(rows, cats);
  const spent = Object.values(byCat).reduce((a, b) => a + b, 0);
  // Money moved into investments this month, net of any sold or redeemed.
  const invested = Math.max(0, -rows.filter((t) => t.category_id === "invest").reduce((a, t) => a + t.amount_paise, 0));

  const ranked = Object.entries(byCat)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, max);
  const rest = ranked.slice(max).reduce((a, [, v]) => a + v, 0);
  const catOf = (id: string) => cats.find((c) => c.id === id);
  const targets: FlowNode[] = top.map(([id, v]) => ({ id, label: catOf(id)?.name ?? id, value: v, color: catOf(id)?.color ?? FLOW_COLORS.other }));
  if (rest > 0) targets.push({ id: "other", label: "Other", value: rest, color: FLOW_COLORS.other });
  if (invested > 0) targets.push({ id: "invest", label: "Invested", value: invested, color: FLOW_COLORS.invested });

  const used = spent + invested;
  const kept = income - used;
  if (kept > 0) targets.push({ id: "kept", label: "Left over", value: kept, color: FLOW_COLORS.kept });

  const sources: FlowNode[] = [];
  if (income > 0) sources.push({ id: "income", label: planned ? "Planned income" : "Income", value: income, color: FLOW_COLORS.income });
  if (kept < 0) sources.push({ id: "savings", label: income > 0 ? "From savings" : "Spent from savings", value: -kept, color: FLOW_COLORS.savings });

  const total = Math.max(income, used);
  return { sources, targets, total, income, spent, invested, planned };
}

