import Papa from "papaparse";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { toDecimal } from "@/lib/money";
import { EXPORT_CSV_HEADERS } from "@/lib/csv-transactions";
import { dayAfter, parseCalendarDate } from "@/lib/finance-guards";

/**
 * Streams the signed-in user's transactions as a CSV download. Query
 * params (`from`, `to` as "YYYY-MM-DD", `accountId`) narrow the range —
 * omit them for a full export. This mirrors the row shape the import
 * dialog expects, so an exported file can be edited and re-imported.
 */
export async function GET(request: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const accountId = searchParams.get("accountId");
  const currency = searchParams.get("currency");
  const includeTransfers = searchParams.get("includeTransfers") === "1";
  if ((from && !parseCalendarDate(from)) || (to && !parseCalendarDate(to)) ||
      (from && to && from > to)) {
    return new Response("Invalid date range (expected YYYY-MM-DD).", { status: 400 });
  }
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    return new Response("Invalid currency.", { status: 400 });
  }

  let query = db
    .selectFrom("transactions")
    .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
    .leftJoin("categories", "categories.id", "transactions.categoryId")
    .select([
      "transactions.date as date",
      "transactions.type as type",
      "finance_accounts.name as accountName",
      "categories.name as categoryName",
      "transactions.amount as amount",
      "transactions.currency as currency",
      "transactions.merchant as merchant",
      "transactions.description as description",
      "transactions.notes as notes",
      "transactions.tags as tags",
    ])
    .where("transactions.userId", "=", user.id);

  // Default exports can be re-imported. Transfer legs require a linked
  // two-account transfer workflow; offer a separate full-ledger export.
  if (!includeTransfers) query = query.where("transactions.type", "in", ["INCOME", "EXPENSE"]);
  if (currency) query = query.where("transactions.currency", "=", currency);

  if (from) query = query.where("transactions.date", ">=", parseCalendarDate(from)!);
  if (to) query = query.where("transactions.date", "<", dayAfter(to)!);
  if (accountId) {
    query = query.where("transactions.accountId", "=", accountId);
  }

  const rows = await query.orderBy("transactions.date", "asc").execute();

  const csvRows = rows.map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    type: r.type,
    account: r.accountName,
    category: r.categoryName ?? "",
    amount: toDecimal(r.amount).toFixed(4),
    currency: r.currency,
    merchant: r.merchant ?? "",
    description: r.description ?? "",
    notes: r.notes ?? "",
    tags: r.tags.join(","),
  }));

  const csv = Papa.unparse(csvRows, {
    columns: [...EXPORT_CSV_HEADERS],
    escapeFormulae: true,
  });
  const filename = `transactions-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
