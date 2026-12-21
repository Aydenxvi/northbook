"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarRange, ArrowUpRight } from "lucide-react";
import { formatCurrency } from "@/lib/money";
import type { SpendingHeatmapData } from "@/lib/spending-heatmap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export function SpendingHeatmap({ data, currency }: { data: SpendingHeatmapData; currency: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const active = data.cells.find((day) => day.day === selected && !day.isFuture);
  return (
    <Card className="nb-heatmap-panel overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2"><CalendarRange className="size-4 text-primary" /> Spending rhythm</CardTitle>
          <p className="mt-2 text-xs text-muted-foreground">Last 13 calendar weeks · {currency} only · selected analytics period</p>
        </div>
        <span className="nb-heatmap-tag">{data.activeDays} spending days</span>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="nb-heatmap-summary">
          <div><span>Period spending</span><strong>{formatCurrency(data.total, currency)}</strong></div>
          <div><span>Expenses recorded</span><strong>{data.transactionCount}</strong></div>
          <div><span>Highest day</span><strong>{data.maxDay ? formatCurrency(data.maxDay.amount, currency) : "—"}</strong></div>
        </div>
        <div className="nb-heatmap-scroll" role="group" aria-label="Daily spending heatmap">
          <div className="nb-heatmap-weekdays" aria-hidden="true">
            {WEEKDAY_LABELS.map((label, i) => <span key={i}>{label}</span>)}
          </div>
          <div className="nb-heatmap-grid">
            {data.cells.map((day) => (
              <button
                type="button"
                key={day.day}
                disabled={day.isFuture}
                aria-label={`${day.day}: ${day.count} expenses, ${formatCurrency(day.amount, currency)}`}
                aria-pressed={selected === day.day}
                title={`${day.day} · ${formatCurrency(day.amount, currency)} · ${day.count} entries`}
                onClick={() => setSelected(day.day)}
                className={`nb-heatmap-cell nb-heatmap-level-${day.intensity}${day.isFuture ? " is-future" : ""}${selected === day.day ? " is-selected" : ""}`}
              />
            ))}
          </div>
        </div>
        <div className="nb-heatmap-bottom">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Less {([0,1,2,3,4] as const).map((level) => <span key={level} aria-hidden="true" className={`nb-heatmap-legend nb-heatmap-level-${level}`} />)} More
          </div>
          <div aria-live="polite" className="text-xs text-muted-foreground">
            {active ? <>
              <span className="font-semibold text-foreground">{active.day}</span> · {formatCurrency(active.amount, currency)} · {active.count} entries
              <Link className="ml-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline" href={`/transactions?type=EXPENSE&from=${active.day}&to=${active.day}`}>
                View day <ArrowUpRight className="size-3" />
              </Link>
            </> : "Choose a day to inspect its expenses"}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
