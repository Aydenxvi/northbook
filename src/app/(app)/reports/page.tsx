import Link from "next/link";
import { format, addMonths, endOfMonth } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Percent,
  Download,
} from "lucide-react";

import { PageHeading } from "@/components/layout/page-heading";
import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { addMoney, formatCurrency, subtractMoney, toDecimal } from "@/lib/money";
import { getIcon } from "@/lib/icon-map";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import { ImportButton } from "@/components/reports/import-button";
import { ExportRange } from "@/components/reports/export-range";
import { PrintReportButton } from "@/components/reports/print-report-button";
import type { ImportAccountOption, ImportCategoryOption } from "@/lib/csv-transactions";

export const metadata = { title: "Reports — Northbook" };

type SearchParams = Promise<{ month?: string; currency?: string }>;

function parseMonthParam(value: string | undefined): Date {
  const match = value ? /^(\d{4})-(\d{2})$/.exec(value) : null;
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, 1);
}

function monthParam(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await requireUser();

  const accounts = await db
    .selectFrom("finance_accounts")
    .select(["id", "name", "currency"])
    .where("userId", "=", user.id)
    .where("isArchived", "=", false)
    .orderBy("createdAt", "asc")
    .execute();

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <FileText className="size-6" />
        </div>
        <div>
          <p className="font-medium text-foreground">No data yet</p>
          <p className="text-sm text-muted-foreground">
            Add an account to generate monthly reports.
          </p>
        </div>
        <Button asChild>
          <Link href="/accounts">Add an account</Link>
        </Button>
      </div>
    );
  }

  const currencies = [...new Set(accounts.map((a) => a.currency))];
  const selectedCurrency =
    params.currency && currencies.includes(params.currency) ? params.currency : currencies[0];

  const period = parseMonthParam(params.month);
  const periodEnd = endOfMonth(period);
  const prevMonth = addMonths(period, -1);
  const nextMonth = addMonths(period, 1);

  const categoryOptionRows = await db
    .selectFrom("categories")
    .select(["id", "name", "type"])
    .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
    .execute();

  const monthTx = await db
    .selectFrom("transactions")
    .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
    .leftJoin("categories", "categories.id", "transactions.categoryId")
    .select([
      "transactions.type as type",
      "transactions.amount as amount",
      "transactions.categoryId as categoryId",
      "categories.name as categoryName",
      "categories.icon as categoryIcon",
      "categories.color as categoryColor",
    ])
    .where("transactions.userId", "=", user.id)
    .where("finance_accounts.currency", "=", selectedCurrency)
    .where("transactions.type", "in", ["INCOME", "EXPENSE"])
    .where("transactions.date", ">=", period)
    .where("transactions.date", "<=", periodEnd)
    .execute();

  const income = monthTx
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const expense = monthTx
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => addMoney(sum, t.amount), toDecimal(0));
  const net = subtractMoney(income, expense);
  const savingsRate = income.isZero() ? null : net.dividedBy(income).times(100).toNumber();

  const categoryTotals = new Map<
    string,
    { name: string; icon: string; color: string; amount: ReturnType<typeof toDecimal> }
  >();
  for (const tx of monthTx) {
    if (tx.type !== "EXPENSE") continue;
    const key = tx.categoryId ?? "uncategorized";
    const amount = toDecimal(tx.amount);
    const existing = categoryTotals.get(key);
    if (existing) existing.amount = addMoney(existing.amount, amount);
    else
      categoryTotals.set(key, {
        name: tx.categoryName ?? "Uncategorized",
        icon: tx.categoryIcon ?? "tag",
        color: tx.categoryColor ?? "#6b7280",
        amount,
      });
  }
  const categoryRows = [...categoryTotals.values()].sort((a, b) =>
    b.amount.minus(a.amount).toNumber()
  );

  // These are selected calendar dates, not UTC instants. Serializing a local
  // midnight to UTC could otherwise shift the requested date backwards.
  const fromDate = format(period, "yyyy-MM-dd");
  const toDate = format(periodEnd, "yyyy-MM-dd");

  const importAccounts: ImportAccountOption[] = accounts;
  const importCategories: ImportCategoryOption[] = categoryOptionRows.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as "INCOME" | "EXPENSE",
  }));

  return (
    <div className="nb-print-report flex flex-col gap-6">
      <PageHeading eyebrow="INSIGHTS / 07" title="Financial reports"
        description="Your monthly statement, import history and CSV exports."
        icon={FileText} action={<div className="flex flex-wrap items-center gap-2">
          <PrintReportButton />
          <ImportButton accounts={importAccounts} categories={importCategories} />
          <Button variant="outline" asChild>
            <a href={`/api/export/transactions?from=${fromDate}&to=${toDate}&currency=${selectedCurrency}`}>
              <Download className="size-4" />
              Export this month ({selectedCurrency})
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href="/api/export/transactions">
              <Download className="size-4" />
              Export all (income / expense)
            </a>
          </Button>
        </div>} />

      <ExportRange currency={selectedCurrency} accounts={accounts} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" asChild>
            <Link href={{ pathname: "/reports", query: { month: monthParam(prevMonth), currency: selectedCurrency } }}>
              <ChevronLeft className="size-4" />
              <span className="sr-only">Previous month</span>
            </Link>
          </Button>
          <span className="min-w-36 text-center text-sm font-medium text-foreground">
            {format(period, "MMMM yyyy")}
          </span>
          <Button variant="outline" size="icon" asChild>
            <Link href={{ pathname: "/reports", query: { month: monthParam(nextMonth), currency: selectedCurrency } }}>
              <ChevronRight className="size-4" />
              <span className="sr-only">Next month</span>
            </Link>
          </Button>
        </div>

        {currencies.length > 1 && (
          <form method="get" className="flex items-center gap-2">
            <input type="hidden" name="month" value={monthParam(period)} />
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
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Income"
          value={formatCurrency(income, selectedCurrency)}
          icon={TrendingUp}
          tone="good"
        />
        <StatCard
          label="Expenses"
          value={formatCurrency(expense, selectedCurrency)}
          icon={TrendingDown}
          tone="bad"
        />
        <StatCard
          label="Net"
          value={formatCurrency(net, selectedCurrency, { signDisplay: "always" })}
          icon={PiggyBank}
          tone="good"
        />
        <StatCard
          label="Savings rate"
          value={savingsRate === null ? "—" : `${savingsRate.toFixed(1)}%`}
          icon={Percent}
          tone="good"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Spending by category — {format(period, "MMMM")}</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No expenses recorded this month.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {categoryRows.map((c) => {
                const Icon = getIcon(c.icon);
                const pct = expense.isZero() ? 0 : c.amount.dividedBy(expense).times(100).toNumber();
                return (
                  <div key={c.name} className="flex items-center gap-3 py-3">
                    <div
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${c.color}1a`, color: c.color }}
                    >
                      <Icon className="size-4" />
                    </div>
                    <span className="flex-1 text-sm text-foreground">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{pct.toFixed(1)}%</span>
                    <span className="w-24 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
                      {formatCurrency(c.amount, selectedCurrency)}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center gap-3 py-3">
                <span className="flex-1 text-sm font-semibold text-foreground">Total</span>
                <span className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(expense, selectedCurrency)}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
