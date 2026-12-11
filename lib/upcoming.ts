import { addMonths, daysInMonth, dayOf, monthStart } from "./dates";
import { shiftDays } from "./finance";
import type { Cadence, RecurringItem } from "./analytics";

/** One expected charge on the bills calendar. */
export type UpcomingBill = {
  key: string;
  name: string;
  category_id: string;
  date: string;
  amount: number;
  variable: boolean;
  /** The expected date has passed and the charge hasn't shown up yet. */
  late: boolean;
};

/** The same day `n` months later, kept inside short months (Jan 31 → Feb 28). */
function sameDayMonthsLater(iso: string, n: number, day = dayOf(iso)): string {
  const m = addMonths(monthStart(iso), n);
  return `${m.slice(0, 8)}${String(Math.min(day, daysInMonth(m))).padStart(2, "0")}`;
}

const STEP: Record<Cadence, (iso: string, k: number, day: number) => string> = {
  weekly: (iso, k) => shiftDays(iso, 7 * k),
  monthly: (iso, k, day) => sameDayMonthsLater(iso, k, day),
  quarterly: (iso, k, day) => sameDayMonthsLater(iso, 3 * k, day),
  yearly: (iso, k, day) => sameDayMonthsLater(iso, 12 * k, day),
};

/**
 * Every recurring charge expected from today through the next `days` days, soonest first.
 * Investments (SIPs) are left out: they're money kept, not bills.
 * A charge whose date has passed without showing up is placed on today and marked late.
 */
export function upcomingBills(recurring: RecurringItem[], today: string, days = 30): UpcomingBill[] {
  const end = shiftDays(today, days - 1);
  const out: UpcomingBill[] = [];
  for (const r of recurring) {
    if (r.category_id === "invest") continue;
    const base = { key: r.key, name: r.name, category_id: r.category_id, amount: r.amount, variable: r.variable };
    const day = dayOf(r.next);
    let k = 0;
    let date = r.next;
    if (date < today) {
      out.push({ ...base, date: today, late: true });
      // carry on from the next cycle after the one that's late
      while (date < today && k < 400) date = STEP[r.cadence](r.next, ++k, day);
    }
    while (date <= end && k < 400) {
      out.push({ ...base, date, late: false });
      date = STEP[r.cadence](r.next, ++k, day);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
}

/** Expected charges grouped by date, with the total for each day. */
export function billsByDay(bills: UpcomingBill[]): Map<string, { total: number; bills: UpcomingBill[] }> {
  const map = new Map<string, { total: number; bills: UpcomingBill[] }>();
  for (const b of bills) {
    const d = map.get(b.date) ?? { total: 0, bills: [] };
    d.total += b.amount;
    d.bills.push(b);
    map.set(b.date, d);
  }
  return map;
}
