import type { ProjectedOccurrence } from "@/lib/recurring-preview";

/**
 * PostgreSQL money amounts use NUMERIC(18,4). This model uses scaled BigInts,
 * never floating point, until values are converted to chart coordinates.
 * It is a *scenario*, not a statement or an instruction to post payments.
 */
const MONEY_SCALE = 10_000n;
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseFixed4(value: string): bigint {
  const match = /^(-?)(\d{1,14})(?:\.(\d{1,4}))?$/.exec(value);
  if (!match) throw new Error("Invalid monetary amount in cash-flow projection");
  const absolute = BigInt(match[2]) * MONEY_SCALE + BigInt((match[3] ?? "").padEnd(4, "0") || "0");
  return match[1] === "-" ? -absolute : absolute;
}

export function formatFixed4(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / MONEY_SCALE;
  const fraction = (absolute % MONEY_SCALE).toString().padStart(4, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export type CashflowPoint = {
  date: string;
  value: number;
};

export interface CashflowProjection {
  openingBalance: string;
  closingBalance: string;
  lowestBalance: string;
  firstNegativeAt: string | null;
  projectedIncome: string;
  projectedExpenses: string;
  eventCount: number;
  points: CashflowPoint[];
}

/** Input entries must already be filtered to ONE currency and owned accounts. */
export function projectCashflow(
  openingBalance: string,
  entries: Pick<ProjectedOccurrence, "date" | "type" | "amount">[],
  now: Date,
  days = 30,
): CashflowProjection {
  if (!Number.isFinite(now.getTime()) || !Number.isInteger(days) || days < 1 || days > 90) {
    throw new Error("Invalid cash-flow projection window");
  }
  const end = now.getTime() + days * DAY_MS;
  const events = entries
    .filter((entry) => Number.isFinite(new Date(entry.date).getTime()) && new Date(entry.date).getTime() > now.getTime() && new Date(entry.date).getTime() < end)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const opening = parseFixed4(openingBalance);
  let current = opening;
  let lowest = opening;
  let firstNegativeAt: string | null = opening < 0n ? now.toISOString() : null;
  let projectedIncome = 0n;
  let projectedExpenses = 0n;
  let eventIndex = 0;
  const points: CashflowPoint[] = [{ date: now.toISOString(), value: Number(formatFixed4(opening)) }];

  for (let day = 1; day <= days; day++) {
    const boundary = now.getTime() + day * DAY_MS;
    // Treat entries at the same instant atomically; the order of records
    // must not create a fictitious overdraft if income and expense coincide.
    while (eventIndex < events.length && new Date(events[eventIndex].date).getTime() < boundary) {
      const instant = new Date(events[eventIndex].date).getTime();
      let delta = 0n;
      while (eventIndex < events.length && new Date(events[eventIndex].date).getTime() === instant) {
        const event = events[eventIndex++];
        const amount = parseFixed4(event.amount);
        if (amount < 0n || !["EXPENSE", "INCOME"].includes(event.type)) {
          throw new Error("Invalid scheduled transaction");
        }
        if (event.type === "INCOME") {
          delta += amount;
          projectedIncome += amount;
        } else {
          delta -= amount;
          projectedExpenses += amount;
        }
      }
      current += delta;
      if (current < lowest) lowest = current;
      if (current < 0n && !firstNegativeAt) firstNegativeAt = new Date(instant).toISOString();
    }
    points.push({ date: new Date(boundary).toISOString(), value: Number(formatFixed4(current)) });
  }

  return {
    openingBalance: formatFixed4(opening),
    closingBalance: formatFixed4(current),
    lowestBalance: formatFixed4(lowest),
    firstNegativeAt,
    projectedIncome: formatFixed4(projectedIncome),
    projectedExpenses: formatFixed4(projectedExpenses),
    eventCount: eventIndex,
    points,
  };
}
