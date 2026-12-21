import { describe, expect, it } from "vitest";
import { calculateBudgetPace } from "@/lib/budget-pacing";
import { serializeBudgetCsv } from "@/lib/budget-csv";

describe("budget CSV export", () => {
  it("uses UTF-8 BOM, exact decimal values and CRLF rows", () => {
    const row = calculateBudgetPace({ id: "1", categoryId: "c", categoryName: "Rent", currency: "TRY", limit: "2000.0001", spent: "999.9999" }, "2026-11", "2026-11-28");
    const csv = serializeBudgetCsv("2026-11", [row]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"2000.0001","999.9999","1000.0002"');
    expect(csv).toContain("\r\n");
  });
  it("keeps over-budget negative values as numeric spreadsheet cells", () => {
    const row = calculateBudgetPace({ id: "3", categoryId: "c3", categoryName: "Groceries", currency: "USD", limit: "10.0000", spent: "12.2500" }, "2026-11", "2026-11-28");
    expect(serializeBudgetCsv("2026-11", [row])).toContain('"-2.2500"');
  });
  it("escapes quotes and prevents spreadsheet formula execution", () => {
    const row = calculateBudgetPace({ id: "2", categoryId: "c2", categoryName: '=SUM("A1")', currency: "USD", limit: "10.0000", spent: "1.0000" }, "2026-11", "2026-11-28");
    const csv = serializeBudgetCsv("2026-11", [row]);
    expect(csv).toContain('"\'=SUM(""A1"")"');
  });
});
