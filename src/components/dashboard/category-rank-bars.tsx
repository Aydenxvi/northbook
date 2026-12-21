import { getIcon } from "@/lib/icon-map";
import { formatCurrency } from "@/lib/money";

export interface CategorySlice {
  id: string;
  name: string;
  icon: string;
  amount: number;
  color: string;
}

/**
 * Ranked horizontal bars for a part-to-whole breakdown — preferred over a
 * pie/donut per the dataviz guidance ("compare the parts, rank them, tell
 * close values apart" -> ranked bars on one baseline, largest first).
 */
export function CategoryRankBars({
  slices,
  currency,
}: {
  slices: CategorySlice[];
  currency: string;
}) {
  const max = Math.max(1, ...slices.map((s) => s.amount));

  if (slices.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No expenses recorded this month yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {slices.map((slice) => {
        const Icon = getIcon(slice.icon);
        const widthPct = Math.max(3, (slice.amount / max) * 100);
        return (
          <div key={slice.id} className="flex items-center gap-3">
            <div
              className="flex size-7 shrink-0 items-center justify-center rounded-md"
              style={{ backgroundColor: `${slice.color}1a`, color: slice.color }}
            >
              <Icon className="size-3.5" />
            </div>
            <div className="flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="truncate text-sm text-foreground">
                  {slice.name}
                </span>
                <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                  {formatCurrency(slice.amount, currency)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${widthPct}%`, backgroundColor: slice.color }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
