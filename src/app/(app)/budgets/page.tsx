import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, PiggyBank } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";
import { addMoney, formatCurrency } from "@/lib/money";
import { format, addMonths } from "date-fns";

import { requireUser, requireUserRecord } from "@/server/dal";
import { db } from "@/server/db";
import { toDecimal } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { AddBudgetButton } from "@/components/budgets/add-budget-button";
import { BudgetRow, type BudgetRowData } from "@/components/budgets/budget-row";
import { calculateBudgetPace } from "@/lib/budget-pacing";
import { BudgetPaceSummary } from "@/components/budgets/budget-pace-summary";

export const metadata = { title: "Budgets — Northbook" };

type SearchParams = Promise<{ month?: string }>;

function parseMonthParam(value: string | undefined): Date {
  const match = value ? /^(\d{4})-(\d{2})$/.exec(value) : null;
  if (!match || Number(match[1]) < 1900 || Number(match[2]) < 1 || Number(match[2]) > 12) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, 1);
}

function monthParam(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const userRecord = await requireUserRecord();

  const period = parseMonthParam(params.month);
  const periodEnd = addMonths(period, 1);
  const prevMonth = addMonths(period, -1);
  const nextMonth = addMonths(period, 1);

  const [budgets, expenseCategories, spendRows] = await Promise.all([
    db
      .selectFrom("budgets")
      .innerJoin("categories", "categories.id", "budgets.categoryId")
      .select([
        "budgets.id as id",
        "budgets.categoryId as categoryId",
        "budgets.amount as amount",
        "budgets.currency as currency",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
        "categories.color as categoryColor",
      ])
      .where("budgets.userId", "=", user.id)
      .where("budgets.period", "=", period)
      .orderBy("categories.name", "asc")
      .execute(),
    db
      .selectFrom("categories")
      .select(["id", "name"])
      .where("type", "=", "EXPENSE")
      .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
      .orderBy("name", "asc")
      .execute(),
    db
      .selectFrom("transactions")
      .select(["categoryId", "amount", "currency"])
      .where("userId", "=", user.id)
      .where("type", "=", "EXPENSE")
      .where("date", ">=", period)
      .where("date", "<", periodEnd)
      .execute(),
  ]);

  // Spend is only summed against a budget when the transaction's currency
  // matches the budget's — same "no fabricated FX conversion" rule as the
  // dashboard. A mismatched-currency note is shown below if that happens.
  const spendByCategory = new Map<string, Record<string, string>>();
  for (const tx of spendRows) {
    if (!tx.categoryId) continue;
    const byCurrency = spendByCategory.get(tx.categoryId) ?? {};
    byCurrency[tx.currency] = addMoney(byCurrency[tx.currency] ?? "0", tx.amount).toFixed(4);
    spendByCategory.set(tx.categoryId, byCurrency);
  }

  const rows: BudgetRowData[] = budgets.map((b) => ({
    id: b.id,
    categoryId: b.categoryId,
    categoryName: b.categoryName,
    categoryIcon: b.categoryIcon,
    categoryColor: b.categoryColor,
    amount: b.amount,
    currency: b.currency,
    spent: spendByCategory.get(b.categoryId)?.[b.currency] ?? "0.0000",
  }));

  const hasMismatchedCurrencySpend = budgets.some((b) => {
    const byCurrency = spendByCategory.get(b.categoryId);
    if (!byCurrency) return false;
    return Object.keys(byCurrency).some((c) => c !== b.currency);
  });

  const budgetedCategoryIds = new Set(budgets.map((b) => b.categoryId));
  const unbudgetedCategories = expenseCategories.filter(
    (c) => !budgetedCategoryIds.has(c.id)
  );

  const currencyTotals = new Map<string, { budget: ReturnType<typeof toDecimal>; spent: ReturnType<typeof toDecimal> }>();
  for (const row of rows) {
    const totals = currencyTotals.get(row.currency) ?? { budget: toDecimal(0), spent: toDecimal(0) };
    totals.budget = addMoney(totals.budget, row.amount);
    totals.spent = addMoney(totals.spent, row.spent);
    currencyTotals.set(row.currency, totals);
  }

  const today = format(new Date(), "yyyy-MM-dd");
  const paces = rows.map(row => calculateBudgetPace({
    id: row.id, categoryId: row.categoryId, categoryName: row.categoryName,
    currency: row.currency, limit: row.amount, spent: row.spent,
  }, monthParam(period), today));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="PLANNING / 03" title="Monthly budgets"
        description="Give every category a plan. Stay in control without the guesswork."
        icon={PiggyBank} action={<AddBudgetButton categories={unbudgetedCategories}
        period={period} defaultCurrency={userRecord.preferredCurrency} />} />

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href={{ pathname: "/budgets", query: { month: monthParam(prevMonth) } }}>
            <ChevronLeft className="size-4" />
            <span className="sr-only">Previous month</span>
          </Link>
        </Button>
        <span className="text-sm font-medium text-foreground">
          {format(period, "MMMM yyyy")}
        </span>
        <Button variant="ghost" size="icon" asChild>
          <Link href={{ pathname: "/budgets", query: { month: monthParam(nextMonth) } }}>
            <ChevronRight className="size-4" />
            <span className="sr-only">Next month</span>
          </Link>
        </Button>
      </div>

      {rows.length > 0 && (
        <section className="nb-budget-summary" aria-label="Budget totals by currency">
          {[...currencyTotals].map(([currency, totals]) => {
            const ratio = totals.budget.isZero() ? 0 : totals.spent.div(totals.budget).times(100).toNumber();
            return <div key={currency} className="nb-budget-summary-tile">
              <div className="flex items-center justify-between gap-2"><span className="nb-eyebrow">MONTHLY PLAN</span><span className="nb-currency-mini">{currency}</span></div>
              <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{formatCurrency(totals.budget, currency)}</p>
              <div className="mt-4 flex justify-between gap-3 text-xs text-muted-foreground"><span>Spent {formatCurrency(totals.spent, currency)}</span><span>{ratio.toFixed(0)}%</span></div>
              <div className="nb-budget-meter mt-2"><div style={{width: `${Math.min(100, Math.max(0, ratio))}%`}} /></div>
            </div>;
          })}
        </section>
      )}

      {rows.length > 0 && <BudgetPaceSummary rows={paces} month={monthParam(period)} />}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Export exact budget and spending totals for this month. Each currency stays separate.</p>
          <a href={`/api/export/budgets?month=${monthParam(period)}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary">
            <Download className="size-3.5"/> Download budget CSV
          </a>
        </div>
      )}

      {hasMismatchedCurrencySpend && (
        <p className="text-xs text-muted-foreground">
          Some spending in these categories happened in a different currency
          than the budget — no exchange rate is applied, so it isn&apos;t
          counted toward the progress bars below.
        </p>
      )}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <PiggyBank className="size-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">
              No budgets set for {format(period, "MMMM yyyy")}
            </p>
            <p className="text-sm text-muted-foreground">
              Set a budget for a category to start tracking it here.
            </p>
          </div>
          <AddBudgetButton
            categories={unbudgetedCategories}
            period={period}
            defaultCurrency={userRecord.preferredCurrency}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <BudgetRow
              key={row.id}
              budget={row}
              categories={unbudgetedCategories}
              period={period}
            />
          ))}
        </div>
      )}
    </div>
  );
}
