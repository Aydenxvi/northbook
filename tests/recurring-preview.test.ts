import { describe, expect, it } from "vitest";
import { previewRecurring, type PreviewRule } from "@/lib/recurring-preview";
import { firstScheduledAfter } from "@/lib/recurrence-calendar";

const rule = (changes: Partial<PreviewRule> = {}): PreviewRule => ({
  id: "rule-1", isActive: true, type: "EXPENSE", amount: "120.0000", currency: "TRY",
  merchant: "Rent", description: null, accountName: "Wallet", frequency: "MONTHLY",
  startDate: new Date("2026-01-31T00:00:00Z"),
  nextOccurrence: new Date("2026-11-30T00:00:00Z"), endDate: null, ...changes,
});

describe("schedule preview without posting transactions", () => {
  it("returns upcoming events in order and does not include an overdue backlog", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    const result = previewRecurring([
      rule({ id: "past-due", nextOccurrence: new Date("2026-11-27T00:00:00Z"), frequency: "DAILY" }),
      rule(),
    ], now);
    expect(result[0]?.date.getTime()).toBeGreaterThanOrEqual(now.getTime());
    expect(result.map(x => x.date.getTime())).toEqual([...result.map(x => x.date.getTime())].sort((a,b)=>a-b));
    expect(result.every((x) => x.ruleId !== "past-due")).toBe(true);
    expect(result.some((x) => x.ruleId === "rule-1")).toBe(true);
  });

  it("does not preview paused, expired or out-of-window rules", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    expect(previewRecurring([rule({ isActive: false })], now)).toHaveLength(0);
    expect(previewRecurring([rule({ endDate: new Date("2026-11-01T00:00:00Z") })], now)).toHaveLength(0);
    expect(previewRecurring([rule({ nextOccurrence: new Date("2027-02-01T00:00:00Z") })], now)).toHaveLength(0);
  });

  it("retains the original monthly anchor after changing schedule", () => {
    const anchor = new Date("2026-01-31T00:00:00Z");
    expect(firstScheduledAfter(anchor, new Date("2026-02-28T00:00:00Z"), "MONTHLY").toISOString())
      .toBe("2026-03-31T00:00:00.000Z");
    expect(firstScheduledAfter(new Date("2024-02-29T00:00:00Z"), new Date("2025-02-28T00:00:00Z"), "YEARLY").toISOString())
      .toBe("2026-02-28T00:00:00.000Z");
  });
});
