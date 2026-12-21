import Link from "next/link";
import { format } from "date-fns";
import { LineChart, TrendingUp, TrendingDown, PiggyBank, Percent } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";
import { createFinancialInsights } from "@/lib/financial-insights";
import { Lightbulb, ArrowUpRight, ArrowDownRight } from "lucide-react";

import { requireUser, requireUserRecord } from "@/server/dal";
import { db } from "@/server/db";
import { addMoney, formatCurrency, percentChange, subtractMoney, toDecimal } from "@/lib/money";
import { getSeriesColor, SERIES_OTHER_COLOR } from "@/lib/chart-colors";
import {
  ANALYTICS_RANGES,
  ANALYTICS_RANGE_LABELS,
  parseAnalyticsRange,
  resolveAnalyticsRange,
  monthBucketsBetween,
  type AnalyticsRange,
} from "@/lib/analytics-ranges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  CategoryRankBars,
  type CategorySlice,
} from "@/components/dashboard/category-rank-bars";
import { TrendChart, type TrendPoint } from "@/components/analytics/trend-chart";
import { SpendingHeatmap } from "@/components/analytics/spending-heatmap";
import { buildSpendingHeatmap } from "@/lib/spending-heatmap";
import {
  CategoryExplorer,
  type CategoryOption,
  type CategoryMonthPoint,
  type MerchantTotal,
} from "@/components/analytics/category-explorer";

export const metadata = { title: "Analytics — Northbook" };

const MAX_CATEGORY_SLICES = 6;
const MAX_EXPLORER_CATEGORIES = 8;
const MAX_MERCHANTS_PER_CATEGORY = 5;

type SearchParams = Promise<{ currency?: string; range?: string }>;

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const userRecord = await requireUserRecord();

  const accounts = await db
    .selectFrom("finance_accounts")
    .select(["id", "currency"])
    .where("userId", "=", user.id)
    .where("isArchived", "=", false)
    .orderBy("createdAt", "asc")
    .execute();

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <LineChart className="size-6" />
        </div>
        <div>
          <p className="font-medium text-foreground">No data yet</p>
          <p className="text-sm text-muted-foreground">
            Add an account and a few transactions to see trends here.
          </p>
        </div>
        <Button asChild>
          <Link href="/accounts">Add an account</Link>
        </Button>
      </div>
    );
  }

  const currencies = [...new Set(accounts.map((a) => a.currency))];
  const requestedCurrency = params.currency;
  const selectedCurrency =
    requestedCurrency && currencies.includes(requestedCurrency)
      ? requestedCurrency
      : currencies.includes(userRecord.preferredCurrency)
        ? userRecord.preferredCurrency
        : currencies[0];

  const range = parseAnalyticsRange(params.range);
  const now = new Date();

  const earliestRow = await db
    .selectFrom("transactions")
    .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
    .select((eb) => eb.fn.min("transactions.date").as("earliest"))
    .where("transactions.userId", "=", user.id)
    .where("finance_accounts.currency", "=", selectedCurrency)
    .executeTakeFirst();
  const earliestDate = earliestRow?.earliest ? new Date(earliestRow.earliest) : null;

  const bounds = resolveAnalyticsRange(range, now, earliestDate);
  const queryStart = bounds.previous ? bounds.previous.start : bounds.start;

  const rangeTx = await db
    .selectFrom("transactions")
    .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
    .leftJoin("categories", "categories.id", "transactions.categoryId")
    .select([
      "transactions.type as type",
      "transactions.amount as amount",
      "transactions.date as date",
      "transactions.merchant as merchant",
      "transactions.categoryId as categoryId",
      "categories.name as categoryName",
      "categories.icon as categoryIcon",
    ])
    .where("transactions.userId", "=", user.id)
    .where("finance_accounts.currency", "=", selectedCurrency)
    .where("transactions.type", "in", ["INCOME", "EXPENSE"])
    .where("transactions.date", ">=", queryStart)
    .where("transactions.date", "<=", bounds.end)
    .execute();

  // ── Period comparison (current range vs. the preceding equal-length one) ─
  const inPeriod = (d: Date, start: Date, end: Date) => d >= start && d <= end;

  const currentIncome = rangeTx
    .filter((t) => t.type === "INCOME" && inPeriod(new Date(t.date), bounds.start, bounds.end))
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const currentExpense = rangeTx
    .filter((t) => t.type === "EXPENSE" && inPeriod(new Date(t.date), bounds.start, bounds.end))
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const currentNet = subtractMoney(currentIncome, currentExpense);
  const currentSavingsRate = currentIncome.isZero()
    ? null
    : currentNet.dividedBy(currentIncome).times(100).toNumber();

  let incomeChange: number | null = null;
  let expenseChange: number | null = null;
  let netChange: number | null = null;
  let savingsRateChange: number | null = null;

  if (bounds.previous) {
    const { start: prevStart, end: prevEnd } = bounds.previous;
    const prevIncome = rangeTx
      .filter((t) => t.type === "INCOME" && inPeriod(new Date(t.date), prevStart, prevEnd))
      .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
    const prevExpense = rangeTx
      .filter((t) => t.type === "EXPENSE" && inPeriod(new Date(t.date), prevStart, prevEnd))
      .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
    const prevNet = subtractMoney(prevIncome, prevExpense);
    const prevSavingsRate = prevIncome.isZero() ? null : prevNet.dividedBy(prevIncome).times(100).toNumber();

    incomeChange = percentChange(currentIncome, prevIncome);
    expenseChange = percentChange(currentExpense, prevExpense);
    netChange = percentChange(currentNet, prevNet);
    savingsRateChange =
      currentSavingsRate !== null && prevSavingsRate !== null
        ? currentSavingsRate - prevSavingsRate
        : null;
  }

  // ── Monthly trend over the selected range ────────────────────────────────
  const monthStarts = monthBucketsBetween(bounds.start, bounds.end);
  const monthLabel = (d: Date) => format(d, monthStarts.length > 12 ? "MMM ''yy" : "MMM");
  const bucketKeyOf = (d: Date) => format(d, "yyyy-MM");
  const bucketIndex = new Map<string, number>();
  const trendData: TrendPoint[] = monthStarts.map((d, i) => {
    bucketIndex.set(bucketKeyOf(d), i);
    return { month: monthLabel(d), income: 0, expense: 0, net: 0 };
  });
  for (const tx of rangeTx) {
    const d = new Date(tx.date);
    if (!inPeriod(d, bounds.start, bounds.end)) continue;
    const idx = bucketIndex.get(bucketKeyOf(d));
    if (idx === undefined) continue;
    const amount = toDecimal(tx.amount).toNumber();
    if (tx.type === "INCOME") trendData[idx].income += amount;
    else trendData[idx].expense += amount;
  }
  for (const point of trendData) point.net = point.income - point.expense;

  // ── Category breakdown + drill-down (expenses only, current range) ──────
  const currentExpenseTx = rangeTx.filter(
    (t) => t.type === "EXPENSE" && inPeriod(new Date(t.date), bounds.start, bounds.end)
  );

  const categoryTotals = new Map<
    string,
    { name: string; icon: string; amount: ReturnType<typeof toDecimal> }
  >();
  for (const tx of currentExpenseTx) {
    const key = tx.categoryId ?? "uncategorized";
    const amount = toDecimal(tx.amount);
    const existing = categoryTotals.get(key);
    if (existing) existing.amount = addMoney(existing.amount, amount);
    else
      categoryTotals.set(key, {
        name: tx.categoryName ?? "Uncategorized",
        icon: tx.categoryIcon ?? "tag",
        amount,
      });
  }
  const sortedCategories = [...categoryTotals.entries()].sort(
    (a, b) => b[1].amount.minus(a[1].amount).toNumber()
  );
  const topCategories = sortedCategories.slice(0, MAX_CATEGORY_SLICES);
  const otherTotal = sortedCategories
    .slice(MAX_CATEGORY_SLICES)
    .reduce((sum, [, c]) => addMoney(sum, c.amount), toDecimal(0));

  const categorySlices: CategorySlice[] = topCategories.map(([id, c], i) => ({
    id,
    name: c.name,
    icon: c.icon,
    amount: c.amount.toNumber(),
    color: getSeriesColor(i),
  }));
  if (!otherTotal.isZero()) {
    categorySlices.push({
      id: "other",
      name: "Other",
      icon: "more-horizontal",
      amount: otherTotal.toNumber(),
      color: SERIES_OTHER_COLOR,
    });
  }

  const explorerCategories = sortedCategories.slice(0, MAX_EXPLORER_CATEGORIES);
  const explorerOptions: CategoryOption[] = explorerCategories.map(([id, c], i) => ({
    id,
    name: c.name,
    icon: c.icon,
    color: getSeriesColor(i),
    amount: c.amount.toNumber(),
  }));

  const monthlySeries: Record<string, CategoryMonthPoint[]> = {};
  const merchantTotals: Record<string, Map<string, ReturnType<typeof toDecimal>>> = {};
  for (const [id] of explorerCategories) {
    monthlySeries[id] = monthStarts.map((d) => ({ month: monthLabel(d), amount: 0 }));
    merchantTotals[id] = new Map();
  }
  for (const tx of currentExpenseTx) {
    const key = tx.categoryId ?? "uncategorized";
    if (!monthlySeries[key]) continue;
    const d = new Date(tx.date);
    const idx = bucketIndex.get(bucketKeyOf(d));
    if (idx !== undefined) monthlySeries[key][idx].amount += toDecimal(tx.amount).toNumber();

    const merchant = tx.merchant || "Other";
    const bucket = merchantTotals[key];
    bucket.set(merchant, addMoney(bucket.get(merchant) ?? 0, tx.amount));
  }
  const topMerchants: Record<string, MerchantTotal[]> = {};
  for (const [id, totals] of Object.entries(merchantTotals)) {
    topMerchants[id] = [...totals.entries()]
      .sort((a, b) => b[1].minus(a[1]).toNumber())
      .slice(0, MAX_MERCHANTS_PER_CATEGORY)
      .map(([merchant, amount]) => ({ merchant, amount: amount.toNumber() }));
  }

  const spendingHeatmap = buildSpendingHeatmap(
    currentExpenseTx.map((tx) => ({ day: format(new Date(tx.date), "yyyy-MM-dd"), amount: tx.amount })),
    format(now, "yyyy-MM-dd"),
  );

  const insights = createFinancialInsights({
    hasTransactions: rangeTx.some((tx) => inPeriod(new Date(tx.date), bounds.start, bounds.end)),
    expenseChangePct: expenseChange,
    incomeChangePct: incomeChange,
    savingsRatePct: currentSavingsRate,
    topCategory: sortedCategories[0] && !currentExpense.isZero() ? {
      name: sortedCategories[0][1].name,
      sharePct: sortedCategories[0][1].amount.dividedBy(currentExpense).times(100).toNumber(),
    } : null,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="INSIGHTS / 06" title="Analytics"
        description="Follow the patterns behind your money, over time."
        icon={LineChart} action={currencies.length > 1 ? (
          <form method="get" className="flex items-center gap-2">
            <input type="hidden" name="range" value={range} />
            <select
              name="currency"
              defaultValue={selectedCurrency}
              className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline" size="sm">
              View
            </Button>
          </form>
        ) : undefined} />

      <div className="nb-analytics-range flex flex-wrap gap-2">
        {ANALYTICS_RANGES.map((r: AnalyticsRange) => (
          <Button key={r} asChild variant={r === range ? "default" : "outline"} size="sm">
            <Link href={{ pathname: "/analytics", query: { range: r, currency: selectedCurrency } }}>
              {ANALYTICS_RANGE_LABELS[r]}
            </Link>
          </Button>
        ))}
      </div>

      {!bounds.previous && (
        <p className="text-xs text-muted-foreground">
          Showing all-time data — there&apos;s no equal-length prior period to compare against.
        </p>
      )}

      <div className="nb-analytics-stats grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Income"
          value={formatCurrency(currentIncome, selectedCurrency)}
          icon={TrendingUp}
          changePct={incomeChange}
          changeLabel="vs prior period"
          tone="good"
        />
        <StatCard
          label="Expenses"
          value={formatCurrency(currentExpense, selectedCurrency)}
          icon={TrendingDown}
          changePct={expenseChange}
          changeLabel="vs prior period"
          tone="bad"
        />
        <StatCard
          label="Net"
          value={formatCurrency(currentNet, selectedCurrency, { signDisplay: "always" })}
          icon={PiggyBank}
          changePct={netChange}
          changeLabel="vs prior period"
          tone="good"
        />
        <StatCard
          label="Savings rate"
          value={currentSavingsRate === null ? "—" : `${currentSavingsRate.toFixed(1)}%`}
          icon={Percent}
          changePct={savingsRateChange}
          changeLabel="pts vs prior period"
          tone="good"
        />
      </div>

      <section className="nb-insights-panel" aria-label="Financial insights">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="nb-eyebrow mb-1"><Lightbulb className="size-3.5" /> AUTOMATIC OBSERVATIONS</p>
            <h2 className="text-lg font-semibold tracking-tight">What your numbers are saying</h2>
          </div>
          <span className="text-xs text-muted-foreground">Based on recorded data · {selectedCurrency}</span>
        </div>
        {insights.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {insights.map((insight) => (
              <div key={insight.id} className={`nb-insight-card nb-insight-${insight.tone}`}>
                <div className="flex items-center gap-2">
                  {insight.tone === "warning" ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
                  <h3 className="text-sm font-semibold">{insight.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{insight.detail}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Add income and expense transactions to see data-backed observations.</p>
        )}
      </section>

      <SpendingHeatmap data={spendingHeatmap} currency={selectedCurrency} />

      <Card>
        <CardHeader>
          <CardTitle>Income, expenses &amp; net over time</CardTitle>
        </CardHeader>
        <CardContent>
          <TrendChart data={trendData} currency={selectedCurrency} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryRankBars slices={categorySlices} currency={selectedCurrency} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Category deep dive</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryExplorer
              options={explorerOptions}
              monthlySeries={monthlySeries}
              topMerchants={topMerchants}
              currency={selectedCurrency}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
