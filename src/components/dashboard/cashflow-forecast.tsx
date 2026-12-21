"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, CalendarClock, ShieldAlert, TrendingUp } from "lucide-react";

import type { CashflowProjection } from "@/lib/cashflow-projection";
import { formatCompactNumber, formatCurrency } from "@/lib/money";
import { useChartMotion } from "@/lib/use-chart-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CashflowForecast({
  projection,
  currency,
  overdueRules,
  truncated,
}: {
  projection: CashflowProjection;
  currency: string;
  overdueRules: number;
  truncated: boolean;
}) {
  const motion = useChartMotion();
  const lowBalance = Number(projection.lowestBalance) < 0;
  const values = projection.points.map((point) => ({
    ...point,
    day: format(new Date(point.date), "MMM d"),
  }));

  return (
    <Card className="nb-projection-card">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="nb-projection-kicker"><TrendingUp className="size-3.5" /> FORWARD LOOK</div>
          <CardTitle className="text-base!">Your next 30 days</CardTitle>
          <p className="text-xs text-muted-foreground">Estimated balance from scheduled entries in {currency}. No exchange-rate conversions.</p>
        </div>
        <span className="nb-projection-pill"><CalendarClock className="size-3.5" /> {projection.eventCount} upcoming</span>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="nb-projection-stats">
          <div>
            <span className="nb-projection-label">Estimated closing balance</span>
            <strong className="nb-projection-value">{formatCurrency(projection.closingBalance, currency)}</strong>
          </div>
          <div>
            <span className="nb-projection-label">Lowest projected balance</span>
            <strong className={`nb-projection-value ${lowBalance ? "text-destructive!" : ""}`}>
              {formatCurrency(projection.lowestBalance, currency)}
            </strong>
          </div>
          <div>
            <span className="nb-projection-label">Scheduled outflow</span>
            <strong className="nb-projection-value">{formatCurrency(projection.projectedExpenses, currency)}</strong>
          </div>
        </div>
        <div className="nb-projection-chart" role="img" aria-label={`Estimated balance after thirty days: ${formatCurrency(projection.closingBalance, currency)}`}>
          <ResponsiveContainer width="100%" height={190}>
            <AreaChart data={values} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="nb-forecast-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.24} />
                  <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.015} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
              <XAxis dataKey="day" minTickGap={25} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} width={48} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value: number) => formatCompactNumber(value)} />
              <Tooltip
                contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
                formatter={(value) => [formatCurrency(Number(value ?? 0), currency), "Estimated balance"]}
              />
              <Area dataKey="value" type="stepAfter" fill="url(#nb-forecast-fill)" stroke="var(--color-primary)" strokeWidth={2.5} dot={false}
                isAnimationActive={motion.animate} animationDuration={motion.duration} animationEasing="ease-out" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {(lowBalance || overdueRules > 0 || truncated) && (
          <div className="nb-projection-warning" role="status">
            <ShieldAlert className="size-4 shrink-0" />
            <span>
              {lowBalance && "Scheduled payments may take the estimated balance below zero. "}
              {overdueRules > 0 && `${overdueRules} overdue rule${overdueRules === 1 ? "" : "s"} need posting; overdue transactions are excluded. `}
              {truncated && "Forecast is capped at 2000 events; it may be incomplete."}
            </span>
          </div>
        )}
        <div className="nb-projection-footer">
          <p>Scenario only · assumes no unscheduled income or expenses. Nothing is posted by this forecast.</p>
          <Link href="/recurring">Manage schedules <ArrowRight className="size-3.5" /></Link>
        </div>
      </CardContent>
    </Card>
  );
}
