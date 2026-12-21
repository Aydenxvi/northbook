import { describe, expect, it } from "vitest";
import { buildSpendingHeatmap } from "@/lib/spending-heatmap";

describe("spending heatmap (read-only and exact)", () => {
  const today = "2026-11-28";

  it("generates 13 Sunday-through-Saturday weeks with accessible day data", () => {
    const result = buildSpendingHeatmap([], today);
    expect(result.cells).toHaveLength(91);
    expect(new Date(`${result.cells[0].day}T00:00:00Z`).getUTCDay()).toBe(0);
    expect(new Date(`${result.cells.at(-1)!.day}T00:00:00Z`).getUTCDay()).toBe(6);
    expect(result.cells.at(-1)?.day).toBe(today);
    expect(result.activeDays).toBe(0);
    expect(result.maxDay).toBeNull();
  });

  it("sums four-place decimal expenses without floating point drift", () => {
    const result = buildSpendingHeatmap([
      { day: today, amount: "0.1000" },
      { day: today, amount: "0.2000" },
      { day: "2026-11-27", amount: "25.0001" },
    ], today);
    expect(result.total).toBe("25.3001");
    expect(result.transactionCount).toBe(3);
    expect(result.activeDays).toBe(2);
    expect(result.cells.find((c) => c.day === today)).toMatchObject({ amount: "0.3000", count: 2 });
    expect(result.maxDay?.day).toBe("2026-11-27");
  });

  it("ignores future dates and days outside the visible window", () => {
    const result = buildSpendingHeatmap([
      { day: "2026-11-29", amount: "500.0000" },
      { day: "2020-01-01", amount: "500.0000" },
      { day: today, amount: "1.0000" },
    ], today);
    expect(result.total).toBe("1.0000");
    expect(result.transactionCount).toBe(1);
  });

  it("rejects invalid calendar dates and negative expenses", () => {
    expect(() => buildSpendingHeatmap([], "2026-02-30")).toThrow();
    expect(() => buildSpendingHeatmap([{ day: today, amount: "-1.0000" }], today)).toThrow();
    expect(() => buildSpendingHeatmap([{ day: "2026-13-01", amount: "1.0000" }], today)).toThrow();
  });

  it("uses consistently ordered non-empty spending intensity levels", () => {
    const data = [1, 3, 7, 9].map((amount, i) => ({ day: `2026-11-${String(20 + i).padStart(2, "0")}`, amount: `${amount}.0000` }));
    const heatmap = buildSpendingHeatmap(data, today);
    expect(data.map((row) => heatmap.cells.find((x) => x.day === row.day)?.intensity)).toEqual([1, 2, 3, 4]);
  });
});
