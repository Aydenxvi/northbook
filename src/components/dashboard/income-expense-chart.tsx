"use client";

import Link from "next/link";
import { ChartNoAxesCombined, Plus } from "lucide-react";
import { useChartMotion } from "@/lib/use-chart-motion";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import { formatCompactNumber, formatCurrency } from "@/lib/money";

export interface MonthlyTotal {
  month: string;
  income: number;
  expense: number;
}

export function IncomeExpenseChart({
  data,
  currency,
}: {
  data: MonthlyTotal[];
  currency: string;
}) {
  const motion = useChartMotion();
  const hasActivity = data.some((point) => point.income !== 0 || point.expense !== 0);
  if (!hasActivity) {
    return (
      <div className="nb-chart-empty" role="status">
        <div className="nb-chart-empty-icon"><ChartNoAxesCombined className="size-6" /></div>
        <p className="font-semibold text-foreground">Your cash flow starts here</p>
        <p className="max-w-xs text-center text-sm text-muted-foreground">Record your first income or expense to reveal your six-month trend.</p>
        <Link href="/transactions" className="nb-chart-empty-link"><Plus className="size-4" /> View transactions</Link>
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
          animationEasing="ease-out"
          name="Income"
          dataKey="income"
          fill="var(--color-income)"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
        <Bar
          isAnimationActive={motion.animate}
          animationDuration={motion.duration + 180}
          animationEasing="ease-out"
          name="Expense"
          dataKey="expense"
          fill="var(--color-expense)"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
