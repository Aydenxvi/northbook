import { format } from "date-fns";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { addMoney } from "@/lib/money";
import { calculateBudgetPace } from "@/lib/budget-pacing";
import { serializeBudgetCsv } from "@/lib/budget-csv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** An authenticated, read-only export of the selected month's budgets. */
export async function GET(request: Request) {
  const user = await requireUser();
  const params = new URL(request.url).searchParams;
  const month = params.get("month");
  const currency = params.get("currency");
  if (!month || !/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(month)) {
    return new Response("Invalid month (YYYY-MM required).", { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    return new Response("Invalid currency.", { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const period = new Date(year, monthNumber - 1, 1);
  const periodEnd = new Date(year, monthNumber, 1);
  const budgetsQuery = db.selectFrom("budgets")
    .innerJoin("categories", "categories.id", "budgets.categoryId")
    .select([
      "budgets.id as id", "budgets.categoryId as categoryId", "budgets.amount as amount",
      "budgets.currency as currency", "categories.name as categoryName",
    ])
    .where("budgets.userId", "=", user.id)
    .where("budgets.period", "=", period);
  const budgets = await (currency ? budgetsQuery.where("budgets.currency", "=", currency) : budgetsQuery).execute();
  const spent = await db.selectFrom("transactions")
    .select(["categoryId", "currency", "amount"])
    .where("userId", "=", user.id)
    .where("type", "=", "EXPENSE")
    .where("date", ">=", period)
    .where("date", "<", periodEnd)
    .execute();
  const byCategoryAndCurrency = new Map<string, string>();
  for (const transaction of spent) {
    if (!transaction.categoryId) continue;
    const key = `${transaction.categoryId}:${transaction.currency}`;
    byCategoryAndCurrency.set(key, addMoney(byCategoryAndCurrency.get(key) ?? "0", transaction.amount).toFixed(4));
  }
  const today = format(new Date(), "yyyy-MM-dd");
  const rows = budgets.map((budget) => calculateBudgetPace({
    id: budget.id, categoryId: budget.categoryId,
    categoryName: budget.categoryName, currency: budget.currency,
    limit: budget.amount,
    spent: byCategoryAndCurrency.get(`${budget.categoryId}:${budget.currency}`) ?? "0.0000",
  }, month, today)).sort((a, b) => a.currency.localeCompare(b.currency) || a.categoryName.localeCompare(b.categoryName));
  const csv = serializeBudgetCsv(month, rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="northbook-budgets-${month}${currency ? `-${currency}` : ""}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
