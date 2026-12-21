/**
 * Read-only expense calendar. Values use exact 4-place integers; the heat
 * levels are relative to other non-empty days in the visible period.
 * Date keys are ISO calendar dates (not instants): no DST arithmetic.
 */
import { formatFixed4, parseFixed4 } from "@/lib/cashflow-projection";

const DAY_MS = 86_400_000;

export interface DailyExpenseInput {
  day: string; // yyyy-MM-dd, in the application's reporting calendar
  amount: string; // non-negative NUMERIC(18,4)
}

export interface SpendingDay {
  day: string;
  count: number;
  amount: string;
  intensity: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

export interface SpendingHeatmapData {
  cells: SpendingDay[];
  total: string;
  activeDays: number;
  transactionCount: number;
  maxDay: SpendingDay | null;
}

function toDayMs(iso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("Invalid calendar day");
  const ms = Date.parse(`${iso}T00:00:00.000Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== iso) {
    throw new Error("Invalid calendar day");
  }
  return ms;
}

/** 13 x 7 calendar cells, Sunday through Saturday, including the current week. */
export function buildSpendingHeatmap(
  transactions: DailyExpenseInput[],
  today: string,
): SpendingHeatmapData {
  const todayMs = toDayMs(today);
  const weekday = new Date(todayMs).getUTCDay();
  const startMs = todayMs - (12 * 7 + weekday) * DAY_MS;
  const finishMs = startMs + 90 * DAY_MS;
  const amounts = new Map<string, { sum: bigint; count: number }>();

  for (const entry of transactions) {
    const dayMs = toDayMs(entry.day);
    if (dayMs < startMs || dayMs > todayMs) continue;
    const amount = parseFixed4(entry.amount);
    if (amount < 0n) throw new Error("Expenses must be non-negative");
    const bucket = amounts.get(entry.day) ?? { sum: 0n, count: 0 };
    bucket.sum += amount;
    bucket.count++;
    amounts.set(entry.day, bucket);
  }

  const nonzero = [...amounts.values()].map((v) => v.sum).filter((v) => v > 0n).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const bins = nonzero.length ? [0.25, 0.50, 0.75].map((pct) => nonzero[Math.ceil(nonzero.length * pct) - 1]) : [];
  let total = 0n;
  let transactionCount = 0;
  let maxDay: SpendingDay | null = null;
  const cells: SpendingDay[] = [];

  for (let dayMs = startMs; dayMs <= finishMs; dayMs += DAY_MS) {
    const day = new Date(dayMs).toISOString().slice(0, 10);
    const bucket = amounts.get(day);
    const amount = bucket?.sum ?? 0n;
    const isFuture = dayMs > todayMs;
    let intensity: SpendingDay["intensity"] = 0;
    if (!isFuture && amount > 0n) intensity = amount <= bins[0] ? 1 : amount <= bins[1] ? 2 : amount <= bins[2] ? 3 : 4;
    const cell: SpendingDay = { day, count: bucket?.count ?? 0, amount: formatFixed4(amount), intensity, isFuture };
    cells.push(cell);
    if (!isFuture) {
      total += amount;
      transactionCount += cell.count;
      if (amount > 0n && (!maxDay || amount > parseFixed4(maxDay.amount))) maxDay = cell;
    }
  }

  return { cells, total: formatFixed4(total), activeDays: nonzero.length, transactionCount, maxDay };
}
