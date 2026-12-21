import { describe, it, expect } from "vitest";
import { advanceByFrequency } from "@/lib/recurrence-calendar";

describe("recurring schedule anchoring", () => {
  it("restores end-of-month dates after February", () => {
    const start = new Date("2026-01-31T12:00:00.000Z");
    const feb = advanceByFrequency(start, "MONTHLY", start);
    const mar = advanceByFrequency(feb, "MONTHLY", start);
    expect(feb.toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(mar.toISOString().slice(0, 10)).toBe("2026-03-31");
  });
  it("restores leap days in leap years", () => {
    const start = new Date("2024-02-29T12:00:00.000Z");
    const next = advanceByFrequency(start, "YEARLY", start);
    expect(next.toISOString().slice(0, 10)).toBe("2025-02-28");
    expect(advanceByFrequency(new Date("2027-02-28T12:00:00Z"), "YEARLY", start).toISOString().slice(0, 10)).toBe("2028-02-29");
  });
});
