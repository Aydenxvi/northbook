import { CalendarClock, ArrowDownRight, ArrowUpRight, Info } from "lucide-react";
import { format } from "date-fns";

import type { ProjectedOccurrence } from "@/lib/recurring-preview";
import { addMoney, formatCurrency } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Server-rendered forecast from rules, not posted transactions. */
export function UpcomingOutlook({ entries, dueCount }: { entries: ProjectedOccurrence[]; dueCount: number }) {
  const totals: Record<string, { incoming: string; outgoing: string }> = {};
  for (const entry of entries) {
    const currency = entry.currency;
    totals[currency] ??= { incoming: "0", outgoing: "0" };
    const key = entry.type === "EXPENSE" ? "outgoing" : "incoming";
    totals[currency][key] = addMoney(totals[currency][key], entry.amount).toFixed(4);
  }

  return (
    <Card className="nb-outlook-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" /> Next 30 days</CardTitle>
          <p className="text-xs text-muted-foreground">A preview of scheduled entries, not completed payments.</p>
        </div>
        <div className="nb-outlook-count" aria-label={`${entries.length} projected events`}>{entries.length} scheduled</div>
      </CardHeader>
      <CardContent className="space-y-4">
        {dueCount > 0 && (
          <div className="nb-outlook-notice"><Info className="size-4 shrink-0" />
            <span>{dueCount} rule{dueCount === 1 ? " has" : "s have"} an overdue occurrence. Use “Run due now” to post them; overdue items are excluded from this forecast.</span>
          </div>
        )}
        {entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No upcoming entries within 30 days.
          </div>
        ) : (
          <>
            <div className="nb-outlook-totals">
              {Object.entries(totals).map(([currency, data]) => (
                <div key={currency} className="nb-outlook-total">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{currency} projected</div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="text-success">+ {formatCurrency(data.incoming, currency, { signDisplay: "never" })}</span>
                    <span className="text-destructive">− {formatCurrency(data.outgoing, currency, { signDisplay: "never" })}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="nb-outlook-list">
              {entries.slice(0, 8).map((entry, i) => (
                <div key={`${entry.ruleId}-${entry.date.toISOString()}`} className="nb-outlook-entry" style={{ animationDelay: `${i * 45}ms` }}>
                  <div className={`nb-outlook-entry-icon ${entry.type === "EXPENSE" ? "is-expense" : "is-income"}`}>
                    {entry.type === "EXPENSE" ? <ArrowDownRight className="size-4" /> : <ArrowUpRight className="size-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{entry.label}</div>
                    <div className="text-xs text-muted-foreground">{format(entry.date, "MMM d, yyyy")} · {entry.accountName}</div>
                  </div>
                  <div className={`shrink-0 text-sm font-semibold tabular-nums ${entry.type === "EXPENSE" ? "text-destructive" : "text-success"}`}>
                    {entry.type === "EXPENSE" ? "−" : "+"}{formatCurrency(entry.amount, entry.currency, { signDisplay: "never" })}
                  </div>
                </div>
              ))}
              {entries.length > 8 && <p className="px-2 pt-3 text-xs text-muted-foreground">And {entries.length - 8} more scheduled events within the forecast window.</p>}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
