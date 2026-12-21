/**
 * Read-only budget pacing. Four-place integer arithmetic preserves ledger
 * precision. Projections are linear scenarios, not guaranteed future spend.
 */
import { parseFixed4, formatFixed4 } from "@/lib/cashflow-projection";

export type BudgetPaceStatus = "over" | "at-risk" | "on-track" | "no-spend" | "past" | "future";
export interface BudgetPaceInput {
  id: string;
  categoryId: string;
  categoryName: string;
  currency: string;
  limit: string;
  spent: string;
}
export interface BudgetPaceResult extends BudgetPaceInput {
  remaining: string;
  projectedMonthEnd: string | null;
  projectedOverage: string | null;
  expectedSpendToDate: string | null;
  usedPercent: number;
  progressPercent: number;
  status: BudgetPaceStatus;
}

function parseMonth(month: string): { year: number; month: number; days: number } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Invalid budget month");
  const [year, monthNumber] = month.split("-").map(Number);
  if (year < 1900 || year > 9999) throw new Error("Invalid budget year");
  return { year, month: monthNumber, days: new Date(Date.UTC(year, monthNumber, 0)).getUTCDate() };
}

export function calculateBudgetPace(
  budget: BudgetPaceInput,
  period: string,
  today: string,
): BudgetPaceResult {
  const { days } = parseMonth(period);
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(today)) throw new Error("Invalid report date");
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || new Date(todayMs).toISOString().slice(0, 10) !== today) throw new Error("Invalid report date");
  const budgeted = parseFixed4(budget.limit);
  const spent = parseFixed4(budget.spent);
  if (budgeted <= 0n || spent < 0n) throw new Error("Invalid budget total");
  const currentMonth = today.slice(0, 7);
  const usedPercent = Number((spent * 10000n) / budgeted) / 100;
  const result: BudgetPaceResult = {
    ...budget,
    remaining: formatFixed4(budgeted - spent),
    projectedMonthEnd: null,
    projectedOverage: null,
    expectedSpendToDate: null,
    usedPercent,
    progressPercent: Math.min(100, Math.max(0, usedPercent)),
    status: period < currentMonth ? "past" : period > currentMonth ? "future" : "no-spend",
  };
  if (period !== currentMonth) return result;
  const elapsed = Number(today.slice(8, 10));
  if (elapsed < 1 || elapsed > days) throw new Error("Invalid day for budget month");
  const projected = (spent * BigInt(days) + BigInt(Math.floor(elapsed / 2))) / BigInt(elapsed);
  const expected = (budgeted * BigInt(elapsed) + BigInt(Math.floor(days / 2))) / BigInt(days);
  result.projectedMonthEnd = formatFixed4(projected);
  result.expectedSpendToDate = formatFixed4(expected);
  result.projectedOverage = projected > budgeted ? formatFixed4(projected - budgeted) : null;
  result.status = spent > budgeted ? "over" : projected > budgeted ? "at-risk" : spent === 0n ? "no-spend" : "on-track";
  return result;
}

export function rankBudgetPaces(rows: BudgetPaceResult[]): BudgetPaceResult[] {
  const severity: Record<BudgetPaceStatus, number> = {
    over: 0, "at-risk": 1, "on-track": 2, "no-spend": 3, past: 4, future: 5,
  };
  return [...rows].sort((a, b) => severity[a.status] - severity[b.status] || b.usedPercent - a.usedPercent || a.categoryName.localeCompare(b.categoryName));
}
