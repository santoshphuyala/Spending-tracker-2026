/**
 * Hand-rolled SVG/div charts (no chart dependency): donut by category,
 * cash-flow bars per period, and cumulative balance line. All take
 * pre-aggregated minor-unit values plus a formatter from the caller.
 */

export interface ChartSegment {
  label: string;
  valueMinor: number;
  color: string;
}

export function DonutChart({
  segments,
  format,
  centerLabel,
}: {
  segments: ChartSegment[];
  format: (minor: number) => string;
  centerLabel: string;
}) {
  const positive = segments.filter((s) => s.valueMinor > 0);
  const total = positive.reduce((sum, s) => sum + s.valueMinor, 0);
  if (total <= 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">—</p>;
  }
  const R = 70;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" role="img">
          <circle cx="90" cy="90" r={R} fill="none" strokeWidth="26" className="stroke-slate-200 dark:stroke-slate-800" />
          {positive.map((seg) => {
            const frac = seg.valueMinor / total;
            const dash = frac * C;
            const el = (
              <circle
                key={seg.label}
                cx="90"
                cy="90"
                r={R}
                fill="none"
                stroke={seg.color}
                strokeWidth="26"
                strokeDasharray={`${Math.max(0, dash - 1.5)} ${C - dash}`}
                strokeDashoffset={-offset}
              >
                <title>{`${seg.label}: ${format(seg.valueMinor)} (${Math.round(frac * 100)}%)`}</title>
              </circle>
            );
            offset += dash;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {centerLabel}
          </span>
          <span className="text-base font-bold">{format(total)}</span>
        </div>
      </div>
      <ul className="min-w-44 flex-1 space-y-1.5">
        {positive.map((seg) => (
          <li key={seg.label} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: seg.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{seg.label}</span>
            <span className="font-medium">{format(seg.valueMinor)}</span>
            <span className="w-10 text-right text-xs text-slate-500 dark:text-slate-400">
              {Math.round((seg.valueMinor / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface CashflowBar {
  label: string;
  incomeMinor: number;
  expenseMinor: number;
}

export function CashflowChart({
  points,
  format,
  incomeLabel,
  expenseLabel,
}: {
  points: CashflowBar[];
  format: (minor: number) => string;
  incomeLabel: string;
  expenseLabel: string;
}) {
  const max = Math.max(1, ...points.flatMap((p) => [Math.abs(p.incomeMinor), Math.abs(p.expenseMinor)]));
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden /> {incomeLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden /> {expenseLabel}
        </span>
      </div>
      <div className="flex h-44 items-end gap-1" role="img" aria-label={`${incomeLabel} / ${expenseLabel}`}>
        {points.map((p) => (
          <div key={p.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex h-36 w-full items-end justify-center gap-0.5">
              <div
                className="w-1/2 max-w-5 rounded-t bg-emerald-500"
                style={{ height: `${Math.max(0, (p.incomeMinor / max) * 100)}%` }}
                title={`${p.label} ${incomeLabel}: ${format(p.incomeMinor)}`}
              />
              <div
                className="w-1/2 max-w-5 rounded-t bg-rose-500"
                style={{ height: `${Math.max(0, (p.expenseMinor / max) * 100)}%` }}
                title={`${p.label} ${expenseLabel}: ${format(p.expenseMinor)}`}
              />
            </div>
            <span className="w-full truncate text-center text-[10px] text-slate-500 dark:text-slate-400">
              {p.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface BalancePoint {
  label: string;
  balanceMinor: number;
}

export function BalanceLineChart({
  points,
  format,
}: {
  points: BalancePoint[];
  format: (minor: number) => string;
}) {
  if (points.length === 0) return null;
  const W = 600;
  const H = 200;
  const PAD = 12;
  const values = points.map((p) => p.balanceMinor);
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (min === max) {
    min -= 100;
    max += 100;
  }
  const range = max - min;
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / Math.max(1, points.length - 1);
  const y = (v: number) => H - PAD - ((v - min) / range) * (H - 2 * PAD);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.balanceMinor).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${(H - PAD).toFixed(1)} L${x(0).toFixed(1)},${(H - PAD).toFixed(1)} Z`;
  const zeroY = y(0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" role="img" preserveAspectRatio="none">
        <path d={area} className="fill-emerald-500/15" />
        <line x1={PAD} x2={W - PAD} y1={zeroY} y2={zeroY} className="stroke-slate-300 dark:stroke-slate-700" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={line} fill="none" className="stroke-emerald-600" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => (
          <circle key={`${p.label}-${i}`} cx={x(i)} cy={y(p.balanceMinor)} r="4" className="fill-emerald-600">
            <title>{`${p.label}: ${format(p.balanceMinor)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}
