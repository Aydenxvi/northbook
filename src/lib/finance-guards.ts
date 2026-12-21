/** Input checks kept independent of the database and UI for reuse in forms and CSV. */

/** PostgreSQL NUMERIC(18,4), with an intentionally lower user-entered limit. */
export function normalizeMoneyInput(raw: unknown, opts: { allowNegative?: boolean; allowZero?: boolean } = {}): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (text.length > 32) return null;
  // No scientific notation, separators or rounding of excess precision.
  if (!/^-?(?:\d+)(?:\.\d{1,4})?$/.test(text)) return null;
  if (!opts.allowNegative && text.startsWith("-")) return null;
  const [wholeRaw, fractional = ""] = text.replace(/^-/, "").split(".");
  const whole = wholeRaw.replace(/^0+(?=\d)/, "");
  const minorUnits = BigInt(whole) * 10000n + BigInt((fractional + "0000").slice(0, 4));
  if (minorUnits > 10_000_000_000_000_000n) return null; // 1 trillion
  if (!opts.allowZero && minorUnits === 0n) return null;
  const fraction = fractional.replace(/0+$/, "");
  return `${text.startsWith("-") && minorUnits !== 0n ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

/** Strict calendar date, unlike new Date("2026-02-31") which normalizes the overflow. */
export function parseCalendarDate(text: unknown): Date | null {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [y, m, d] = text.split("-").map(Number);
  if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

/** Exclusive UTC boundary for range queries, including the whole last day. */
export function dayAfter(text: string): Date | null {
  const date = parseCalendarDate(text);
  if (!date) return null;
  date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

/** Prevent spreadsheet formula evaluation on CSV export. */
export function safeSpreadsheetCell(value: string): string {
  return /^[\s\u0000-\u001f]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
