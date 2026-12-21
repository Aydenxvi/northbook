import Link from "next/link";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  CalendarDays,
  MoveUpRight,
} from "lucide-react";

import { requireUser, requireUserRecord } from "@/server/dal";
import { db } from "@/server/db";
import { addMoney, formatCurrency, subtractMoney, toDecimal } from "@/lib/money";
import { getIcon } from "@/lib/icon-map";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  IncomeExpenseChart,
  type MonthlyTotal,
} from "@/components/dashboard/income-expense-chart";
import {
  CategoryRankBars,
  type CategorySlice,
} from "@/components/dashboard/category-rank-bars";
import { getSeriesColor, SERIES_OTHER_COLOR } from "@/lib/chart-colors";
import { previewRecurring } from "@/lib/recurring-preview";
import { projectCashflow } from "@/lib/cashflow-projection";
import { CashflowForecast } from "@/components/dashboard/cashflow-forecast";
import { BudgetPulse } from "@/components/dashboard/budget-pulse";
import { calculateBudgetPace } from "@/lib/budget-pacing";

export const metadata = { title: "Dashboard — Northbook" };

const MONTHS_OF_HISTORY = 6;
const MAX_CATEGORY_SLICES = 6;

type SearchParams = Promise<{ currency?: string }>;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const userRecord = await requireUserRecord();

  const accounts = await db
    .selectFrom("finance_accounts")
    .selectAll()
    .where("userId", "=", user.id)
    .where("isArchived", "=", false)
    .orderBy("createdAt", "asc")
    .execute();

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Wallet className="size-6" />
        </div>
        <div>
          <p className="font-medium text-foreground">
            Welcome to Northbook
          </p>
          <p className="text-sm text-muted-foreground">
            Add your first account to see your dashboard come to life.
          </p>
        </div>
        <Button asChild>
          <Link href="/accounts">
            <Plus className="size-4" />
            Add an account
          </Link>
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

  const totalsByCurrency = accounts.reduce<Record<string, string>>((acc, a) => {
    acc[a.currency] = addMoney(acc[a.currency] ?? 0, a.currentBalance).toFixed(4);
    return acc;
  }, {});

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const prevMonthStart = startOfMonth(subMonths(now, 1));
  const prevMonthEnd = endOfMonth(subMonths(now, 1));
  const historyStart = startOfMonth(subMonths(now, MONTHS_OF_HISTORY - 1));

  const [incomeExpenseTx, categoryTx, recentTx, monthlyBudgets] = await Promise.all([
    db
      .selectFrom("transactions")
      .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
      .select(["transactions.type as type", "transactions.amount as amount", "transactions.date as date"])
      .where("transactions.userId", "=", user.id)
      .where("finance_accounts.currency", "=", selectedCurrency)
      .where("transactions.type", "in", ["INCOME", "EXPENSE"])
      .where("transactions.date", ">=", historyStart)
      .where("transactions.date", "<=", monthEnd)
      .execute(),
    db
      .selectFrom("transactions")
      .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
      .leftJoin("categories", "categories.id", "transactions.categoryId")
      .select([
        "transactions.amount as amount",
        "transactions.categoryId as categoryId",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
      ])
      .where("transactions.userId", "=", user.id)
      .where("finance_accounts.currency", "=", selectedCurrency)
      .where("transactions.type", "=", "EXPENSE")
      .where("transactions.date", ">=", monthStart)
      .where("transactions.date", "<=", monthEnd)
      .execute(),
    db
      .selectFrom("transactions")
      .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
      .leftJoin("categories", "categories.id", "transactions.categoryId")
      .select([
        "transactions.id as id",
        "transactions.type as type",
        "transactions.amount as amount",
        "transactions.currency as currency",
        "transactions.date as date",
        "transactions.merchant as merchant",
        "transactions.description as description",
        "transactions.transferDirection as transferDirection",
        "finance_accounts.name as accountName",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
        "categories.color as categoryColor",
      ])
      .where("transactions.userId", "=", user.id)
      .orderBy("transactions.date", "desc")
      .orderBy("transactions.id", "desc")
      .limit(6)
      .execute(),
    db.selectFrom("budgets")
      .innerJoin("categories", "categories.id", "budgets.categoryId")
      .select([
        "budgets.id as id", "budgets.categoryId as categoryId",
        "budgets.amount as amount", "budgets.currency as currency",
        "categories.name as categoryName",
      ])
      .where("budgets.userId", "=", user.id)
      .where("budgets.currency", "=", selectedCurrency)
      .where("budgets.period", "=", monthStart)
      .execute(),
  ]);

  const upcomingRules = await db
    .selectFrom("recurring_rules")
    .innerJoin("finance_accounts", "finance_accounts.id", "recurring_rules.accountId")
    .select([
      "recurring_rules.id as id", "recurring_rules.isActive as isActive",
      "recurring_rules.type as type", "recurring_rules.amount as amount",
      "recurring_rules.currency as currency", "recurring_rules.merchant as merchant",
      "recurring_rules.description as description", "recurring_rules.frequency as frequency",
      "recurring_rules.startDate as startDate", "recurring_rules.nextOccurrence as nextOccurrence",
      "recurring_rules.endDate as endDate", "finance_accounts.name as accountName",
    ])
    .where("recurring_rules.userId", "=", user.id)
    .where("finance_accounts.isArchived", "=", false)
    .where("finance_accounts.currency", "=", selectedCurrency)
    .where("recurring_rules.isActive", "=", true)
    .where("recurring_rules.type", "in", ["INCOME", "EXPENSE"])
    .execute();
  const dueRules = upcomingRules.filter((rule) => rule.nextOccurrence <= now).length;
  const forecastLimit = 2000;
  // If a schedule has overdue unposted entries, exclude the entire rule
  // from this balance estimate until the ledger has been caught up.
  const upcomingPreview = previewRecurring(upcomingRules.filter((rule) => rule.nextOccurrence > now).map((rule) => ({
    ...rule,
    type: rule.type as "INCOME" | "EXPENSE",
  })), now, 30, forecastLimit);
  const cashflowForecast = projectCashflow(totalsByCurrency[selectedCurrency] ?? "0", upcomingPreview, now);

  // ── Monthly income/expense buckets (last N months) ──────────────────────
  const monthBuckets: MonthlyTotal[] = [];
  const bucketKeyOf = (d: Date) => format(d, "yyyy-MM");
  const bucketIndex = new Map<string, number>();
  for (let i = MONTHS_OF_HISTORY - 1; i >= 0; i--) {
    const d = subMonths(now, i);
    const key = bucketKeyOf(d);
    bucketIndex.set(key, monthBuckets.length);
    monthBuckets.push({ month: format(d, "MMM"), income: 0, expense: 0 });
  }
  for (const tx of incomeExpenseTx) {
    const key = bucketKeyOf(new Date(tx.date));
    const idx = bucketIndex.get(key);
    if (idx === undefined) continue;
    const amount = toDecimal(tx.amount).toNumber();
    if (tx.type === "INCOME") monthBuckets[idx].income += amount;
    else monthBuckets[idx].expense += amount;
  }

  const thisMonthIncome = incomeExpenseTx
    .filter((t) => t.type === "INCOME" && new Date(t.date) >= monthStart && new Date(t.date) <= monthEnd)
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const thisMonthExpense = incomeExpenseTx
    .filter((t) => t.type === "EXPENSE" && new Date(t.date) >= monthStart && new Date(t.date) <= monthEnd)
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const prevMonthIncome = incomeExpenseTx
    .filter((t) => t.type === "INCOME" && new Date(t.date) >= prevMonthStart && new Date(t.date) <= prevMonthEnd)
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const prevMonthExpense = incomeExpenseTx
    .filter((t) => t.type === "EXPENSE" && new Date(t.date) >= prevMonthStart && new Date(t.date) <= prevMonthEnd)
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));

  const netThisMonth = subtractMoney(thisMonthIncome, thisMonthExpense);
  const netPrevMonth = subtractMoney(prevMonthIncome, prevMonthExpense);

  function pctChange(current: ReturnType<typeof toDecimal>, previous: ReturnType<typeof toDecimal>) {
    if (previous.isZero()) return null;
    return current.minus(previous).dividedBy(previous.abs()).times(100).toNumber();
  }

  // ── Category breakdown (ranked, top N + Other) ──────────────────────────
  const categoryTotals = new Map<string, { name: string; icon: string; amount: ReturnType<typeof toDecimal> }>();
  for (const tx of categoryTx) {
    const key = tx.categoryId ?? "uncategorized";
    const existing = categoryTotals.get(key);
    const amount = toDecimal(tx.amount);
    if (existing) {
      existing.amount = addMoney(existing.amount, amount);
    } else {
      categoryTotals.set(key, {
        name: tx.categoryName ?? "Uncategorized",
        icon: tx.categoryIcon ?? "tag",
        amount,
      });
    }
  }
  const sortedCategories = [...categoryTotals.values()].sort((a, b) =>
    b.amount.minus(a.amount).toNumber()
  );
  const topCategories = sortedCategories.slice(0, MAX_CATEGORY_SLICES);
  const otherTotal = sortedCategories
    .slice(MAX_CATEGORY_SLICES)
    .reduce((sum, c) => addMoney(sum, c.amount), toDecimal(0));

  const categorySlices: CategorySlice[] = topCategories.map((c, i) => ({
    id: c.name,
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

  const spendingByCategory = new Map<string, string>();
  for (const tx of categoryTx) {
    if (!tx.categoryId) continue;
    spendingByCategory.set(tx.categoryId, addMoney(
      spendingByCategory.get(tx.categoryId) ?? "0", tx.amount
    ).toFixed(4));
  }
  const monthKey = format(now, "yyyy-MM");
  const todayKey = format(now, "yyyy-MM-dd");
  const budgetPaces = monthlyBudgets.map((b) => calculateBudgetPace({
    id: b.id, categoryId: b.categoryId, categoryName: b.categoryName,
    currency: b.currency, limit: b.amount,
    spent: spendingByCategory.get(b.categoryId) ?? "0.0000",
  }, monthKey, todayKey));

  const maxAccountBalance = Math.max(
    1,
    ...accounts.filter((a) => a.currency === selectedCurrency).map((a) => toDecimal(a.currentBalance).abs().toNumber())
  );

  return (
    <div className="northbook-dashboard flex flex-col gap-6">
      <div className="nb-enter flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="nb-eyebrow mb-2"><Sparkles className="size-3.5" /> YOUR FINANCIAL OVERVIEW</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Welcome back, {userRecord.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-muted-foreground">
            A clearer picture of your money, all in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currencies.length > 1 && (
            <form method="get" className="flex items-center gap-2">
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
          )}
          <Button asChild>
            <Link href="/transactions">
              <Plus className="size-4" />
              Add transaction
            </Link>
          </Button>
        </div>
      </div>

      {Object.keys(totalsByCurrency).length > 1 && (
        <p className="text-xs text-muted-foreground">
          You hold balances in {Object.keys(totalsByCurrency).length} currencies.
          Figures below are shown in{" "}
          <span className="font-medium text-foreground">{selectedCurrency}</span> only —
          no exchange rate is applied, so amounts in other currencies are not
          included in these totals.
        </p>
      )}

      <section className="nb-hero nb-enter" style={{ animationDelay: "70ms" }}>
        <div className="nb-hero-content">
          <div className="nb-hero-kicker"><span className="nb-live-dot" /> TOTAL AVAILABLE BALANCE <span className="nb-currency-chip">{selectedCurrency}</span></div>
          <div className="nb-hero-number">{formatCurrency(totalsByCurrency[selectedCurrency] ?? 0, selectedCurrency)}</div>
          <div className="nb-hero-caption"><CalendarDays className="size-4" /> Your balance across {accounts.filter(a => a.currency === selectedCurrency).length} active {accounts.filter(a => a.currency === selectedCurrency).length === 1 ? "account" : "accounts"}</div>
          <div className="nb-hero-actions">
            <Link href="/transactions" className="nb-hero-button"><Plus className="size-4" /> New transaction <MoveUpRight className="size-4" /></Link>
            <Link href="/analytics" className="nb-hero-link">Explore insights <ArrowUpRight className="size-4" /></Link>
          </div>
        </div>
        <div className="nb-orbit nb-orbit-one" aria-hidden="true" />
        <div className="nb-orbit nb-orbit-two" aria-hidden="true" />
        <div className="nb-orbit nb-orbit-three" aria-hidden="true" />
        <div className="nb-hero-sheen" aria-hidden="true" />
      </section>

      <div className="nb-dashboard-detail-strip" aria-label="Financial snapshot">
        <div><span className="nb-dashboard-detail-label">TOP SPENDING CATEGORY</span>
          <span className="nb-dashboard-detail-value">{topCategories[0]?.name ?? "No expenses yet"}</span></div>
        <div><span className="nb-dashboard-detail-label">SAVINGS RATE THIS MONTH</span>
          <span className="nb-dashboard-detail-value">{thisMonthIncome.isZero() ? "No income recorded" : `${netThisMonth.dividedBy(thisMonthIncome).times(100).toFixed(1)}%`}</span></div>
        <div><span className="nb-dashboard-detail-label">RECENT ACTIVITY</span>
          <span className="nb-dashboard-detail-value">{recentTx.length === 6 ? "Latest 6 entries" : `${recentTx.length} ${recentTx.length === 1 ? "entry" : "entries"}`}</span></div>
      </div>
      <div className="nb-summary-grid grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Income this month"
          value={formatCurrency(thisMonthIncome, selectedCurrency)}
          icon={TrendingUp}
          changePct={pctChange(thisMonthIncome, prevMonthIncome)}
          changeLabel="vs last month"
          tone="good"
        />
        <StatCard
          label="Expenses this month"
          value={formatCurrency(thisMonthExpense, selectedCurrency)}
          icon={TrendingDown}
          changePct={pctChange(thisMonthExpense, prevMonthExpense)}
          changeLabel="vs last month"
          tone="bad"
        />
        <StatCard
          label="Net this month"
          value={formatCurrency(netThisMonth, selectedCurrency, { signDisplay: "always" })}
          icon={PiggyBank}
          changePct={pctChange(netThisMonth, netPrevMonth)}
          changeLabel="vs last month"
          tone="good"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <CashflowForecast projection={cashflowForecast} currency={selectedCurrency}
          overdueRules={dueRules} truncated={upcomingPreview.length >= forecastLimit} />
        <BudgetPulse rows={budgetPaces} currency={selectedCurrency} month={monthKey} />
      </div>

      <div className="nb-panels nb-enter grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Cash flow <span className="nb-panel-subtitle">· last six months</span></CardTitle>
          </CardHeader>
          <CardContent>
            <IncomeExpenseChart data={monthBuckets} currency={selectedCurrency} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Where your money goes <span className="nb-panel-subtitle">· this month</span></CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryRankBars slices={categorySlices} currency={selectedCurrency} />
          </CardContent>
        </Card>
      </div>

      <div className="nb-panels nb-enter grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {accounts
              .filter((a) => a.currency === selectedCurrency)
              .map((a) => {
                const Icon = getIcon(a.icon);
                const balance = toDecimal(a.currentBalance).toNumber();
                const widthPct = Math.min(100, (Math.abs(balance) / maxAccountBalance) * 100);
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <div
                      className="flex size-7 shrink-0 items-center justify-center rounded-md"
                      style={{ backgroundColor: `${a.color}1a`, color: a.color }}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="flex-1">
                      <div className="mb-1 flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm text-foreground">{a.name}</span>
                        <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                          {formatCurrency(a.currentBalance, a.currency)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full nb-meter-fill"
                          style={{ width: `${widthPct}%`, backgroundColor: a.color }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            {accounts.filter((a) => a.currency !== selectedCurrency).length > 0 && (
              <p className="pt-1 text-xs text-muted-foreground">
                Accounts in other currencies aren&apos;t shown here. Switch the
                currency above to view them.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent transactions</CardTitle>
            <Link href="/transactions" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {recentTx.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No transactions yet.
              </p>
            ) : (
              recentTx.map((t) => {
                const CategoryIcon = t.categoryIcon ? getIcon(t.categoryIcon) : null;
                const isExpense = t.type === "EXPENSE";
                const isIncome = t.type === "INCOME";
                const label =
                  t.merchant || t.description || (t.type === "TRANSFER" ? "Transfer" : "Uncategorized");
                return (
                  <div key={t.id} className="flex items-center gap-3 py-2">
                    <div
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${t.categoryColor ?? "#6b7280"}1a`,
                        color: t.categoryColor ?? "#6b7280",
                      }}
                    >
                      {t.type === "TRANSFER" ? (
                        <ArrowLeftRight className="size-4" />
                      ) : CategoryIcon ? (
                        <CategoryIcon className="size-4" />
                      ) : (
                        <ArrowLeftRight className="size-4" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{label}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.accountName} · {format(new Date(t.date), "MMM d")}
                      </p>
                    </div>
                    <div
                      className={cn(
                        "flex items-center gap-1 text-sm font-semibold tabular-nums",
                        isExpense
                          ? "text-destructive"
                          : isIncome
                            ? "text-success"
                            : "text-foreground"
                      )}
                    >
                      {isIncome && <ArrowUpRight className="size-3.5" />}
                      {isExpense && <ArrowDownRight className="size-3.5" />}
                      {formatCurrency(t.amount, t.currency, { signDisplay: "never" })}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
