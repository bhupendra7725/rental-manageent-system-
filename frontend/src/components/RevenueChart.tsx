import React from 'react';

interface SeriesPoint {
  month: string;
  collected: number;
  outstanding: number;
}

interface RevenueChartProps {
  data: SeriesPoint[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  if (!data.length) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        No billing periods recorded yet.
      </div>
    );
  }

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.collected, d.outstanding))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Monthly rent ledger</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-slate-900 rounded-[2px]" />
            Collected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-500 rounded-[2px]" />
            Outstanding / Overdue
          </span>
        </div>
      </div>

      <div className="h-52 flex items-end gap-4 sm:gap-6 border-b border-slate-200 pb-2 px-1">
        {data.map((point) => {
          const collectedH = Math.round((point.collected / maxVal) * 100);
          const outstandingH = Math.round((point.outstanding / maxVal) * 100);
          return (
            <div key={point.month} className="flex-1 min-w-0 flex flex-col items-center gap-2 h-full justify-end">
              <div className="w-full flex items-end justify-center gap-1.5 h-40">
                <div
                  title={`${point.month} Collected: $${point.collected.toLocaleString()}`}
                  className="w-full max-w-8 bg-slate-900 rounded-t-[2px] transition-all"
                  style={{ height: `${Math.max(point.collected > 0 ? 4 : 0, collectedH)}%` }}
                />
                <div
                  title={`${point.month} Outstanding: $${point.outstanding.toLocaleString()}`}
                  className="w-full max-w-8 bg-amber-500 rounded-t-[2px] transition-all"
                  style={{ height: `${Math.max(point.outstanding > 0 ? 4 : 0, outstandingH)}%` }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                {point.month}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
