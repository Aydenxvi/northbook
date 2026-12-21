import { describe, it, expect } from "vitest";
import { createFinancialInsights } from "@/lib/financial-insights";

describe("data-based financial insights", () => {
  it("shows no guesses when there are no transactions", () => {
    expect(createFinancialInsights({
      hasTransactions: false, expenseChangePct: null, incomeChangePct: null, savingsRatePct: null,
    })).toEqual([]);
  });
  it("labels increased spending as a warning", () => {
    const insights = createFinancialInsights({
      hasTransactions: true, expenseChangePct: 30.25, incomeChangePct: -12,
      savingsRatePct: 22.5, topCategory: { name: "Food", sharePct: 45 },
    });
    expect(insights.find((i) => i.id === "expenses")?.tone).toBe("warning");
    expect(insights.find((i) => i.id === "savings")?.tone).toBe("good");
    expect(insights.find((i) => i.id === "category")?.detail).toContain("45.0%");
  });
});
