import { describe, it, expect } from "vitest";
import { validateImportRow } from "@/lib/csv-transactions";
const accounts = [{ id: "a1", name: "Checking", currency: "TRY" }];
const categories = [{ id: "c1", name: "Food", type: "EXPENSE" as const }];

describe("CSV import guardrails", () => {
  const row = { date: "2026-11-11", type: "EXPENSE", account: "Checking", category: "Food", amount: "29.9999", currency: "TRY" };
  it("preserves exact imported decimals", () => {
    const result = validateImportRow(0, row, accounts, categories);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.row.amount).toBe("29.9999");
  });
  it("rejects currency mismatches and impossible dates", () => {
    expect(validateImportRow(0, { ...row, currency: "USD" }, accounts, categories).ok).toBe(false);
    expect(validateImportRow(0, { ...row, date: "2026-02-30" }, accounts, categories).ok).toBe(false);
    expect(validateImportRow(0, { ...row, amount: "1e3" }, accounts, categories).ok).toBe(false);
  });
});
