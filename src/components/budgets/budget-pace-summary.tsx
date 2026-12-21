import type { CSSProperties } from "react";
import { Activity, AlertTriangle, ArrowUpRight, CircleCheck, Clock3 } from "lucide-react";
import { formatCurrency } from "@/lib/money";
import { rankBudgetPaces, type BudgetPaceResult } from "@/lib/budget-pacing";

export function BudgetPaceSummary({ rows, month }: { rows: BudgetPaceResult[]; month: string }) {
  if (!rows.length) return null;
  const ranked = rankBudgetPaces(rows);
  const isCurrent = rows.some(row => row.projectedMonthEnd !== null);
  const attention = rows.filter(row => row.status === "over" || row.status === "at-risk");
  return (
    <section className="nb-pace-panel" aria-label="Budget pace guidance">
      <div className="nb-pace-head">
        <div className="flex items-center gap-3">
          <span className="nb-pace-icon"><Activity className="size-5" /></span>
          <div><h2 className="font-semibold tracking-tight">Budget pace monitor</h2>
            <p className="text-xs text-muted-foreground">{month} · read-only trend estimate · each currency tracked separately</p>
          </div>
        </div>
        <span className={`nb-pulse-pill ${attention.length ? "is-warning" : ""}`}>
          {attention.length ? <AlertTriangle className="size-3.5" /> : <CircleCheck className="size-3.5" />}
          {attention.length ? `${attention.length} need attention` : isCurrent ? "No projected overruns" : "Recorded totals"}
        </span>
      </div>
      <div className="nb-pace-grid">
        {ranked.map(row => (
          <div className="nb-pace-row" key={row.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">{row.categoryName} <span className="font-normal text-muted-foreground">· {row.currency}</span></strong>
              <span className={`nb-pace-status ${row.status === "over" ? "is-over" : row.status === "at-risk" ? "is-risk" : ""}`}>
                {row.status === "over" ? "Over budget" : row.status === "at-risk" ? "At risk" : row.status === "past" ? "Completed month" : row.status === "future" ? "Upcoming" : row.status === "no-spend" ? "No spend" : "On track"}
              </span>
            </div>
            <div className="nb-pulse-track" role="progressbar" aria-label={`${row.categoryName} budget usage`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(row.usedPercent))}>
              <span className={row.status === "over" ? "is-over" : row.status === "at-risk" ? "is-risk" : ""} style={{ "--pulse-progress": `${row.progressPercent}%` } as CSSProperties}/>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{formatCurrency(row.spent, row.currency)} spent of {formatCurrency(row.limit, row.currency)}</span>
              <span className="inline-flex items-center gap-1">{row.projectedMonthEnd !== null ? <><Clock3 className="size-3"/> Pace: {formatCurrency(row.projectedMonthEnd, row.currency)} at month-end</> : <><ArrowUpRight className="size-3" />{formatCurrency(row.remaining, row.currency)} remaining</>}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Linear pacing projects today&apos;s average daily spending across the rest of this month. It is not a prediction or an automatic transaction.</p>
    </section>
  );
}
