"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { getIcon } from "@/lib/icon-map";
import { formatCompactNumber, formatCurrency } from "@/lib/money";

export interface CategoryOption {
  id: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
}

export interface CategoryMonthPoint {
  month: string;
  amount: number;
}

export interface MerchantTotal {
  merchant: string;
  amount: number;
}

/**
 * Pick a category to drill into: its monthly trend over the selected
 * range, and the merchants driving that spend. Client-side because the
 * selection is pure UI state — all the data for every category is already
 * on the page, computed server-side once.
 */
export function CategoryExplorer({
  options,
  monthlySeries,
  topMerchants,
  currency,
}: {
  options: CategoryOption[];
  monthlySeries: Record<string, CategoryMonthPoint[]>;
  topMerchants: Record<string, MerchantTotal[]>;
  currency: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(options[0]?.id ?? null);

  if (options.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No categorized expenses in this range yet.
      </p>
    );
  }

  const selected = options.find((o) => o.id === selectedId) ?? options[0];
  const series = monthlySeries[selected.id] ?? [];
  const merchants = topMerchants[selected.id] ?? [];
  const maxMerchant = Math.max(1, ...merchants.map((m) => m.amount));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const Icon = getIcon(opt.icon);
          const isActive = opt.id === selected.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedId(opt.id)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-transparent bg-foreground text-background"
                  : "border-border bg-transparent text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="size-3.5" style={{ color: isActive ? undefined : opt.color }} />
              {opt.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="mb-2 text-xs text-muted-foreground">
            {selected.name} by month
          </p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                width={44}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                tickFormatter={(value: number) => formatCompactNumber(value)}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  color: "var(--popover-foreground)",
                  fontSize: 12,
                }}
                formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
              />
              <Line
                type="monotone"
                dataKey="amount"
                name={selected.name}
                stroke={selected.color}
                strokeWidth={2}
                dot={{ r: 3, fill: selected.color, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-2">
          <p className="mb-2 text-xs text-muted-foreground">Top merchants</p>
          {merchants.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No merchant detail for this category.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {merchants.map((m) => (
                <div key={m.merchant} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-foreground">{m.merchant}</span>
                    <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                      {formatCurrency(m.amount, currency)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, (m.amount / maxMerchant) * 100)}%`,
                        backgroundColor: selected.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
