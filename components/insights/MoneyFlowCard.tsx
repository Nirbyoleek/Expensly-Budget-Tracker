"use client";

import { useMemo, useState } from "react";
import { addMonths, monthLong, monthStart } from "@/lib/dates";
import { inr, inrCompact } from "@/lib/money";
import { moneyFlow, type FlowNode } from "@/lib/moneyflow";
import type { Category, Transaction } from "@/lib/types";
import "./insights-extra.css";

const W = 360, LEFT_X = 96, RIGHT_X = 236, BAR = 8, GAP = 6, SLOT = 32, FLOW_H = 170;

type Placed = FlowNode & { y: number; h: number; mid: number };

/**
 * Stacks one column. Each bar is as thick as its share of the money, but every node gets at least
 * one label's height of room, so small categories stay readable and their labels sit beside their bars.
 */
function place(nodes: FlowNode[], scale: number): { nodes: Placed[]; height: number } {
  let y = 0;
  const out = nodes.map((n) => {
    const h = Math.max(2, n.value * scale);
    const slot = Math.max(SLOT, h + GAP);
    const p = { ...n, y: y + (slot - h) / 2, h, mid: y + slot / 2 };
    y += slot;
    return p;
  });
  return { nodes: out, height: y };
}

const shift = (col: Placed[], dy: number) => col.map((n) => ({ ...n, y: n.y + dy, mid: n.mid + dy }));
const short = (s: string, n = 17) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const share = (v: number, total: number) => { const p = (v / total) * 100; return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };

/** A band from one side to the other, its top and bottom edges as smooth curves. */
function band(y0: number, y1: number, z0: number, z1: number) {
  const a = LEFT_X + BAR, b = RIGHT_X, m = (a + b) / 2;
  return `M${a},${y0} C${m},${y0} ${m},${z0} ${b},${z0} L${b},${z1} C${m},${z1} ${m},${y1} ${a},${y1} Z`;
}

export default function MoneyFlowCard({ tx, cats, today, plannedIncome }: { tx: Transaction[]; cats: Category[]; today: string; plannedIncome?: number }) {
  const thisMonth = monthStart(today), lastMonth = addMonths(thisMonth, -1);
  const [month, setMonth] = useState(thisMonth);
  const [focus, setFocus] = useState<string | null>(null);
  const f = useMemo(() => moneyFlow({ tx, cats, month, plannedIncome: month === thisMonth ? plannedIncome : undefined }), [tx, cats, month, thisMonth, plannedIncome]);

  const scale = f.total > 0 ? FLOW_H / f.total : 0;
  const L = place(f.sources, scale), R = place(f.targets, scale);
  const height = Math.max(L.height, R.height, 120);
  const left = shift(L.nodes, (height - L.height) / 2);
  const right = shift(R.nodes, (height - R.height) / 2);

  // Pour each source into the targets in order, so the bands never cross.
  const links: { id: string; d: string; color: string; target: string; source: string; value: number }[] = [];
  let si = 0, ti = 0, sOff = 0, tOff = 0;
  while (si < left.length && ti < right.length) {
    const s = left[si], t = right[ti];
    const v = Math.min(s.value - sOff, t.value - tOff);
    if (v > 0) {
      const sy = s.y + (sOff / s.value) * s.h, ty = t.y + (tOff / t.value) * t.h;
      const sh = (v / s.value) * s.h, th = (v / t.value) * t.h;
      links.push({ id: `${s.id}-${t.id}`, d: band(sy, sy + sh, ty, ty + th), color: t.color, target: t.id, source: s.id, value: v });
    }
    sOff += v; tOff += v;
    if (sOff >= s.value) { si++; sOff = 0; }
    if (tOff >= t.value) { ti++; tOff = 0; }
  }

  const label = `${monthLong(month)}: ${f.sources.map((s) => `${s.label} ${inr(s.value)}`).join(", ")}. Went to ${f.targets.map((t) => `${t.label} ${inr(t.value)}`).join(", ")}.`;
  const lit = (id: string) => !focus || focus === id;

  return (
    <section className="card ins-flow o4" id="flow">
      <div className="section-h">
        <h2>Money flow</h2>
        <div className="seg seg-sm" role="group" aria-label="Month">
          <button aria-pressed={month === thisMonth} onClick={() => { setMonth(thisMonth); setFocus(null); }}>This month</button>
          <button aria-pressed={month === lastMonth} onClick={() => { setMonth(lastMonth); setFocus(null); }}>Last month</button>
        </div>
      </div>
      {f.total === 0 ? (
        <p className="empty">Nothing came in or went out in {monthLong(month)} yet.</p>
      ) : (
        <>
          <svg className="flow" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} onClick={(e) => { if (e.target === e.currentTarget) setFocus(null); }}>
            {links.map((l) => (
              <path key={l.id} d={l.d} fill={l.color} className="flow-link" opacity={lit(l.target) ? 0.34 : 0.08}>
                <title>{`${f.sources.find((s) => s.id === l.source)?.label} → ${f.targets.find((t) => t.id === l.target)?.label}: ${inr(l.value)}`}</title>
              </path>
            ))}
            {left.map((n) => (
              <g key={n.id}>
                <rect x={LEFT_X} y={n.y} width={BAR} height={n.h} rx={3} fill={n.color} />
                <text x={LEFT_X - 8} y={n.mid - 3} textAnchor="end" className="flow-name">{n.label}</text>
                <text x={LEFT_X - 8} y={n.mid + 11} textAnchor="end" className="flow-amt">{inrCompact(n.value)}</text>
              </g>
            ))}
            {right.map((n) => (
              <g key={n.id} className="flow-target" opacity={lit(n.id) ? 1 : 0.45} onClick={() => setFocus(focus === n.id ? null : n.id)}>
                <rect x={RIGHT_X} y={n.y} width={BAR} height={n.h} rx={3} fill={n.color} />
                <rect x={RIGHT_X} y={n.mid - SLOT / 2} width={W - RIGHT_X} height={SLOT} fill="transparent" />
                <text x={RIGHT_X + BAR + 8} y={n.mid - 3} className="flow-name">{short(n.label)}<title>{n.label}</title></text>
                <text x={RIGHT_X + BAR + 8} y={n.mid + 11} className="flow-amt">{inrCompact(n.value)} · {share(n.value, f.total)}</text>
              </g>
            ))}
          </svg>
          <p className="hint flow-foot">
            {f.planned ? "Using your planned income until your salary shows up. " : ""}
            {f.income > 0 && f.income >= f.spent + f.invested
              ? `You kept ${inr(f.income - f.spent - f.invested)} of ${inr(f.income)}${f.invested ? ` and invested ${inr(f.invested)}` : ""}.`
              : f.income > 0
                ? `Spending and investing ran ${inr(f.spent + f.invested - f.income)} past income.`
                : "Add your income to see how much of it you keep."}
          </p>
        </>
      )}
    </section>
  );
}
