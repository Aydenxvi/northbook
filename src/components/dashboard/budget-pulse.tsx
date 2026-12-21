import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight, Compass, AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { formatCurrency } from "@/lib/money";
import { rankBudgetPaces, type BudgetPaceResult } from "@/lib/budget-pacing";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";

export function BudgetPulse({ rows, currency, month }: {
  rows: BudgetPaceResult[];
  currency: string;
  month: string;
}) {
  const ranked = rankBudgetPaces(rows);
  const alerts = rows.filter(row => row.status === "over" || row.status === "at-risk").length;
  return (
    <Card className="nb-pulse-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <p className="nb-projection-kicker"><Compass className="size-3.5" /> SPENDING CONTROL</p>
          <CardTitle className="text-base!">Budget pulse</CardTitle>
          <p className="text-xs text-muted-foreground">{month} · {currency} only · compared with a straight-line monthly pace</p>
        </div>
        <span className={`nb-pulse-pill ${alerts ? "is-warning" : ""}`}>
          {alerts ? <AlertTriangle className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
          {alerts ? `${alerts} to review` : rows.length ? "On track" : "No budgets"}
        </span>
      </CardHeader>
      <CardContent className="space-y-4">
        {ranked.length === 0 ? (
          <div className="nb-pulse-empty">
            <p className="font-medium text-foreground">Give your spending a reference point.</p>
            <p className="text-xs text-muted-foreground">Set a monthly budget to compare real expenses with your plan.</p>
            <Link href="/budgets" className="nb-pulse-action"><Plus className="size-3.5" /> Create budget</Link>
          </div>
        ) : (
          <div className="nb-pulse-list">
            {ranked.slice(0, 4).map(row => (
              <Link href={`/transactions?type=EXPENSE&category=${encodeURIComponent(row.categoryId)}&from=${month}-01&to=${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`} key={row.id} className="nb-pulse-item" aria-label={`${row.categoryName}: ${formatCurrency(row.spent, currency)} spent; ${row.status.replace("-", " ")}`}>
                <div className="nb-pulse-heading"><strong>{row.categoryName}</strong><span>{formatCurrency(row.spent, currency)} <span className="text-muted-foreground">/ {formatCurrency(row.limit, currency)}</span></span></div>
                <div className="nb-pulse-track" role="progressbar" aria-valuenow={Math.min(100, Math.round(row.usedPercent))} aria-valuemin={0} aria-valuemax={100} aria-label={`${row.categoryName} budget used`}>
                  <span className={row.status === "over" ? "is-over" : row.status === "at-risk" ? "is-risk" : ""} style={{ "--pulse-progress": `${row.progressPercent}%` } as CSSProperties} />
                </div>
                <div className="nb-pulse-meta"><span className={row.status === "over" ? "text-destructive" : row.status === "at-risk" ? "text-warning" : "text-muted-foreground"}>
                  {row.status === "over" ? "Over budget" : row.status === "at-risk" ? "Projected to exceed limit" : row.status === "no-spend" ? "No spending recorded" : "Within monthly pace"}
                </span><ArrowUpRight className="size-3.5" /></div>
              </Link>
            ))}
          </div>
        )}
        <div className="nb-projection-footer"><p>Estimate only. Future spending can change; no transactions are created.</p><Link href="/budgets">All budgets <ArrowUpRight className="size-3.5" /></Link></div>
      </CardContent>
    </Card>
  );
}
