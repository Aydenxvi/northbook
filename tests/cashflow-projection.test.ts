import { describe, expect, it } from "vitest";
import { formatFixed4, parseFixed4, projectCashflow } from "@/lib/cashflow-projection";

const now = new Date("2026-11-28T12:00:00.000Z");
const event = (date: string, type: "INCOME" | "EXPENSE", amount: string) => ({ date: new Date(date), type, amount });

describe("30-day cash flow preview (read-only)", () => {
  it("never rounds away one ten-thousandth", () => {
    expect(parseFixed4("900.0001") + parseFixed4("0.0002")).toBe(parseFixed4("900.0003"));
    expect(formatFixed4(parseFixed4("-12.2500"))).toBe("-12.2500");
  });

  it("calculates incoming, outgoing, trough and closing precisely", () => {
    const projection = projectCashflow("100.0000", [
      event("2026-11-29T13:00:00.000Z", "EXPENSE", "120.0000"),
      event("2026-12-01T13:00:00.000Z", "INCOME", "80.0125"),
      event("2026-12-03T13:00:00.000Z", "EXPENSE", "0.0001"),
    ], now);
    expect(projection.eventCount).toBe(3);
    expect(projection.projectedIncome).toBe("80.0125");
    expect(projection.projectedExpenses).toBe("120.0001");
    expect(projection.closingBalance).toBe("60.0124");
    expect(projection.lowestBalance).toBe("-20.0000");
    expect(projection.firstNegativeAt).toBe("2026-11-29T13:00:00.000Z");
    expect(projection.points).toHaveLength(31);
  });

  it("does not invent an overdraft when equal-time events net to zero", () => {
    const result = projectCashflow("0.0000", [
      event("2026-11-29T13:00:00.000Z", "EXPENSE", "100.0000"),
      event("2026-11-29T13:00:00.000Z", "INCOME", "100.0000"),
    ], now);
    expect(result.lowestBalance).toBe("0.0000");
    expect(result.firstNegativeAt).toBeNull();
    expect(result.closingBalance).toBe("0.0000");
  });

  it("excludes overdue entries and anything outside the window", () => {
    const result = projectCashflow("50.0000", [
      event("2026-11-28T11:00:00.000Z", "EXPENSE", "30"),
      event("2027-01-01T00:00:00.000Z", "EXPENSE", "30"),
    ], now);
    expect(result.eventCount).toBe(0);
    expect(result.closingBalance).toBe("50.0000");
  });

  it("refuses invalid amounts and projection windows", () => {
    expect(() => parseFixed4("1.00001")).toThrow();
    expect(() => projectCashflow("0", [event("2026-11-29T00:00:00Z", "EXPENSE", "-1")], now)).toThrow();
    expect(() => projectCashflow("0", [], new Date("invalid"))).toThrow();
    expect(() => projectCashflow("0", [], now, 500)).toThrow();
  });
});
