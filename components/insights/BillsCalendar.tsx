"use client";

import { useMemo, useState } from "react";
import { firstWeekdayMon, longDate, dayOf } from "@/lib/dates";
import { shiftDays } from "@/lib/finance";
import { inr, inrCompact } from "@/lib/money";
import { billsByDay, upcomingBills } from "@/lib/upcoming";
import type { RecurringItem } from "@/lib/analytics";
import type { Category } from "@/lib/types";
import "./insights-extra.css";

const DAYS = 28;
const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

/** The next four weeks of expected bills and subscriptions, as a small calendar. */
export default function BillsCalendar({ recurring, cats, today, onMerchant }: { recurring: RecurringItem[]; cats: Category[]; today: string; onMerchant: (name: string) => void }) {
  const bills = useMemo(() => upcomingBills(recurring, today, DAYS), [recurring, today]);
  const byDay = useMemo(() => billsByDay(bills), [bills]);
  const firstDue = bills[0]?.date ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const sel = picked ?? firstDue;
  if (!bills.length) return null;

  // Start on the Monday of this week so the grid lines up with weekdays.
  const lead = (firstWeekdayMon(today) + dayOf(today) - 1) % 7;
  const start = shiftDays(today, -lead);
  const cells = Array.from({ length: Math.ceil((lead + DAYS) / 7) * 7 }, (_, i) => shiftDays(start, i));
  const end = shiftDays(today, DAYS - 1);
  const total = bills.reduce((a, b) => a + b.amount, 0);
  const max = Math.max(1, ...[...byDay.values()].map((d) => d.total));
  const color = (id: string) => cats.find((c) => c.id === id)?.color ?? "var(--muted)";
  const day = sel ? byDay.get(sel) : undefined;

  return (
    <div className="bills-cal">
      <div className="bills-cal-h">
        <span className="eyebrow">Next 4 weeks</span>
        <b className="num">{inr(total)}</b>
        <span className="hint">across {bills.length} charge{bills.length === 1 ? "" : "s"}</span>
      </div>
      <div className="bills-grid" role="grid" aria-label="Bills due in the next four weeks">
        {WEEK.map((w, i) => <span key={i} className="bills-wd" aria-hidden="true">{w}</span>)}
        {cells.map((iso) => {
          const d = byDay.get(iso);
          const inRange = iso >= today && iso <= end;
          return (
            <button
              key={iso}
              type="button"
              className="bills-day"
              data-today={iso === today || undefined}
              data-off={!inRange || undefined}
              aria-pressed={sel === iso}
              disabled={!d}
              aria-label={d ? `${longDate(iso)}: ${d.bills.map((b) => `${b.name} ${inr(b.amount)}`).join(", ")}` : longDate(iso)}
              onClick={() => setPicked(iso)}
              style={d ? { ["--heat" as string]: String(0.25 + 0.75 * (d.total / max)) } : undefined}
            >
              <span className="bills-num">{dayOf(iso)}</span>
              {d && (
                <span className="bills-dots" aria-hidden="true">
                  {d.bills.slice(0, 3).map((b) => <i key={b.key} style={{ background: color(b.category_id) }} />)}
                </span>
              )}
              {d && <small className="num" aria-hidden="true">{inrCompact(d.total)}</small>}
            </button>
          );
        })}
      </div>
      {day && sel && (
        <div className="bills-detail">
          <span className="hint">{sel === today ? "Today" : longDate(sel)}</span>
          {day.bills.map((b) => (
            <button key={b.key + b.date} type="button" className="list-row as-btn" onClick={() => onMerchant(b.name)}>
              <span className="dot" style={{ background: color(b.category_id) }} />
              <span className="grow"><b className="ellipsis">{b.name}</b>{b.late && <span className="hint">Due now, not in your statements yet</span>}</span>
              <span className="num"><b>{b.variable ? "~" : ""}{inr(b.amount)}</b></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
