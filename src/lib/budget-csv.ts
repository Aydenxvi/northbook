import type { BudgetPaceResult } from "@/lib/budget-pacing";
import { safeSpreadsheetCell } from "@/lib/finance-guards";

const HEADERS = [
  "Month", "Category", "Currency", "Budget", "Spent", "Remaining", "Status", "Estimated month-end spend",
];

function quote(value: string): string {
  return `"${safeSpreadsheetCell(value).replace(/"/g, '""')}"`;
}

/** Validated ledger numbers can be negative without becoming CSV formulas. */
function quoteMoney(value: string): string {
  if (!/^-?\d{1,14}\.\d{4}$/.test(value)) throw new Error("Invalid budget CSV money value");
  return `"${value}"`;
}

/** Spreadsheet-safe CSV for a single, authenticated export; never combines currencies. */
export function serializeBudgetCsv(month: string, rows: BudgetPaceResult[]): string {
  const body = rows.map((row) => [
    quote(month), quote(row.categoryName), quote(row.currency), quoteMoney(row.limit),
    quoteMoney(row.spent), quoteMoney(row.remaining), quote(row.status),
    row.projectedMonthEnd === null ? quote("") : quoteMoney(row.projectedMonthEnd),
  ].join(","));
  return "\uFEFF" + [HEADERS.map(quote).join(","), ...body].join("\r\n") + "\r\n";
}
