import { describe, it, expect } from "vitest";
import { normalizeMoneyInput, parseCalendarDate, dayAfter, safeSpreadsheetCell } from "@/lib/finance-guards";

describe("exact monetary input", () => {
  it("preserves four-decimal precision for large numbers", () => {
    expect(normalizeMoneyInput("999999999999.9999")).toBe("999999999999.9999");
    expect(normalizeMoneyInput("0.0001")).toBe("0.0001");
    expect(normalizeMoneyInput("001.2300")).toBe("1.23");
  });
  it("rejects exponent notation, over-precision, invalid and negative payments", () => {
    for (const text of ["1e4", "0.00001", "-4", "0", "Infinity", "NaN", "1,000", "1000000000000.0001"]) {
      expect(normalizeMoneyInput(text)).toBeNull();
    }
    expect(normalizeMoneyInput("-20.22", { allowNegative: true, allowZero: true })).toBe("-20.22");
    expect(normalizeMoneyInput("0", { allowZero: true })).toBe("0");
  });
});

describe("calendar boundaries", () => {
  it("does not normalize nonexistent dates", () => {
    expect(parseCalendarDate("2026-02-30")).toBeNull();
    expect(parseCalendarDate("2026-13-01")).toBeNull();
    expect(parseCalendarDate("2024-02-29")?.toISOString()).toBe("2024-02-29T00:00:00.000Z");
  });
  it("treats export 'through' date as inclusive", () => {
    expect(dayAfter("2026-11-30")?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
  it("prevents formula-shaped spreadsheet cells", () => {
    expect(safeSpreadsheetCell("=1+1")).toBe("'=1+1");
    expect(safeSpreadsheetCell("Hello")).toBe("Hello");
  });
});

describe("transaction date filter safety", () => {
  it("includes the full final day with an exclusive upper bound", () => {
    const bound = dayAfter("2026-11-11")!;
    expect(new Date("2026-11-11T23:59:59.999Z") < bound).toBe(true);
    expect(new Date("2026-11-12T00:00:00.000Z") < bound).toBe(false);
  });
  it("rejects wrong formats and day overflow before constructing SQL", () => {
    for (const invalid of ["2026-02-29", "2026-00-10", "11/11/2026", "2026-11-31", "broken"]) {
      expect(parseCalendarDate(invalid)).toBeNull();
      expect(dayAfter(invalid)).toBeNull();
    }
  });
});
