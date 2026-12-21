import { describe, expect, it } from "vitest";
import { calculateBudgetPace, rankBudgetPaces } from "@/lib/budget-pacing";

const base = { id: "b1", categoryId: "c1", categoryName: "Food", currency: "TRY", limit: "3100.0000", spent: "500.0000" };

describe("budget pacing (exact, read-only)", () => {
  it("calculates elapsed days, projected usage and available amount", () => {
    const row = calculateBudgetPace(base, "2026-01", "2026-01-10");
    expect(row.status).toBe("on-track");
    expect(row.projectedMonthEnd).toBe("1550.0000");
    expect(row.expectedSpendToDate).toBe("1000.0000");
    expect(row.remaining).toBe("2600.0000");
  });
  it("flags pace risks separately from already overspent", () => {
    expect(calculateBudgetPace({ ...base, spent: "1500.0000" }, "2026-01", "2026-01-10").status).toBe("at-risk");
    expect(calculateBudgetPace({ ...base, spent: "3200.0000" }, "2026-01", "2026-01-10").status).toBe("over");
  });
  it("preserves four-place precision for small and huge values", () => {
    const row = calculateBudgetPace({ ...base, limit: "999999999999.9999", spent: "0.0001" }, "2026-02", "2026-02-01");
    expect(row.remaining).toBe("999999999999.9998");
    expect(row.projectedMonthEnd).toBe("0.0028");
  });
  it("handles leap years, last day and zero spending", () => {
    expect(calculateBudgetPace({ ...base, spent: "0.0000" }, "2028-02", "2028-02-28").expectedSpendToDate).toBe("2993.1034");
    expect(calculateBudgetPace(base, "2026-01", "2026-01-31").projectedMonthEnd).toBe("500.0000");
    expect(calculateBudgetPace({ ...base, spent: "0.0000" }, "2026-01", "2026-01-31").status).toBe("no-spend");
  });
  it("does not extrapolate historical or future months", () => {
    expect(calculateBudgetPace(base, "2026-09", "2026-11-28").projectedMonthEnd).toBeNull();
    expect(calculateBudgetPace(base, "2026-12", "2026-11-28").status).toBe("future");
  });
  it("rejects malformed calendar periods and negative spend", () => {
    expect(() => calculateBudgetPace(base, "2026-19", "2026-11-28")).toThrow();
    expect(() => calculateBudgetPace(base, "2026-02", "2026-02-30")).toThrow();
    expect(() => calculateBudgetPace({ ...base, spent: "-0.0001" }, "2026-01", "2026-01-20")).toThrow();
  });
  it("ranks overspending and at-risk categories before on-track categories", () => {
    const rows = ["100.0000", "3300.0000", "1800.0000"].map((spent, i) => calculateBudgetPace({ ...base, id: `b${i}`, spent }, "2026-01", "2026-01-10"));
    expect(rankBudgetPaces(rows).map(row => row.status)).toEqual(["over", "at-risk", "on-track"]);
  });
});
