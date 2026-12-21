"use client";

import { useChartMotion } from "@/lib/use-chart-motion";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import { formatCompactNumber, formatCurrency } from "@/lib/money";

export interface TrendPoint {
  month: string;
  income: number;
  expense: number;
  net: number;
}

/**
 * Income/expense bars plus a net line, all three sharing one y-axis (same
 * currency unit) — a dual-axis chart would be the anti-pattern here, a
 * shared axis is not.
 */
export function TrendChart({
  data,
  currency,
}: {
  data: TrendPoint[];
  currency: string;
}) {
  const motion = useChartMotion();
  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          width={48}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickFormatter={(value: number) => formatCompactNumber(value)}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            color: "var(--popover-foreground)",
            fontSize: 12,
          }}
          formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
        />
        <Legend
          iconType="circle"
          formatter={(value: string) => (
            <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>
              {value}
            </span>
          )}
        />
        <Bar
          isAnimationActive={motion.animate}
          animationDuration={motion.duration}
          name="Income"
          dataKey="income"
          fill="var(--color-income)"
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
        />
        <Bar
          isAnimationActive={motion.animate}
          animationDuration={motion.duration + 180}
          name="Expense"
          dataKey="expense"
          fill="var(--color-expense)"
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
        />
        <Line
          isAnimationActive={motion.animate}
          animationDuration={motion.duration}
          name="Net"
          type="monotone"
          dataKey="net"
          stroke="var(--color-series-1)"
          strokeWidth={2}
          dot={{ r: 3, fill: "var(--color-series-1)", strokeWidth: 0 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
