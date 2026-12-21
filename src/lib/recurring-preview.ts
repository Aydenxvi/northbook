import { advanceByFrequency } from "@/lib/recurrence-calendar";

/** Read-only projection. Never posts or changes a financial record. */
export interface PreviewRule {
  id: string;
  isActive: boolean;
  type: "INCOME" | "EXPENSE";
  amount: string;
  currency: string;
  merchant: string | null;
  description: string | null;
  accountName: string;
  frequency: string;
  startDate: Date;
  nextOccurrence: Date;
  endDate: Date | null;
}

export type ProjectedOccurrence = {
  ruleId: string;
  date: Date;
  type: "INCOME" | "EXPENSE";
  amount: string;
  currency: string;
  accountName: string;
  label: string;
};

/**
 * Preview only the next 30 days (the default) from active rules.
 * Past-due items are intentionally omitted: they are a separate backlog
 * controlled by "Run due now". Do not include projections in balances.
 * Limits prevent accidental unbounded work for ancient rules or daily schedules.
 */
export function previewRecurring(
  rules: PreviewRule[],
  now: Date,
  days = 30,
  maxItems = 240,
): ProjectedOccurrence[] {
  if (!Number.isFinite(now.getTime()) || !Number.isInteger(days) || days < 1 || days > 366) return [];
  const horizon = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const results: ProjectedOccurrence[] = [];

  for (const rule of rules) {
    if (!rule.isActive || results.length >= maxItems) continue;
    let occurrence = new Date(rule.nextOccurrence);
    const startDate = new Date(rule.startDate);
    const endDate = rule.endDate ? new Date(rule.endDate) : null;
    if (!Number.isFinite(occurrence.getTime())) continue;

    // Do not forecast future events from a rule whose backlog is unposted.
    // Predicting that rule's later debits while ignoring its missed ones
    // makes forecasts misleading; it must first be caught up explicitly.
    if (occurrence <= now) continue;

    let perRule = 0;
    while (occurrence < horizon && (!endDate || occurrence <= endDate) && perRule < 60 && results.length < maxItems) {
      results.push({
        ruleId: rule.id,
        date: new Date(occurrence),
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        accountName: rule.accountName,
        label: rule.merchant || rule.description || "Scheduled entry",
      });
      const next = advanceByFrequency(occurrence, rule.frequency, startDate);
      if (next <= occurrence) break;
      occurrence = next;
      perRule++;
    }
  }

  return results.sort((a, b) => a.date.getTime() - b.date.getTime() || a.label.localeCompare(b.label));
}
