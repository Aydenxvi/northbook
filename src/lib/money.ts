import Decimal from "decimal.js";

/**
 * All ledger arithmetic goes through decimal.js — never native floats —
 * because floating point cannot represent most decimal fractions exactly
 * (0.1 + 0.2 !== 0.3) and that drift is unacceptable for financial records.
 * Postgres NUMERIC columns come back from the driver as strings, which is
 * exactly what Decimal wants as input.
 */

export type MoneyInput = string | number | Decimal;

export function toDecimal(value: MoneyInput): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

export function addMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

export function subtractMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function multiplyMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).times(toDecimal(b));
}

export function divideMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).dividedBy(toDecimal(b));
}

/** Round to the currency's minor-unit precision (2 for most, 0 for e.g. JPY). */
export function roundMoney(value: MoneyInput, decimals = 2): Decimal {
  return toDecimal(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
}

/** Serialize for storage in a Postgres NUMERIC(18,4) column. */
export function toDbString(value: MoneyInput): string {
  return toDecimal(value).toFixed(4);
}

export function isNegative(value: MoneyInput): boolean {
  return toDecimal(value).isNegative();
}

export function isZero(value: MoneyInput): boolean {
  return toDecimal(value).isZero();
}

const CURRENCY_LOCALE: Record<string, string> = {
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  TRY: "tr-TR",
  KGS: "ky-KG",
};

/** Format a decimal/string amount as a localized currency string. */
export function formatCurrency(
  value: MoneyInput,
  currency: string,
  opts: { signDisplay?: "auto" | "always" | "never" } = {}
): string {
  const amount = toDecimal(value).toNumber();
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? "en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      signDisplay: opts.signDisplay ?? "auto",
    }).format(amount);
  } catch {
    // Unknown currency code — fall back to a plain decimal + code.
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** Percent change of `current` vs `previous`, or null when there's no baseline. */
export function percentChange(current: MoneyInput, previous: MoneyInput): number | null {
  const prev = toDecimal(previous);
  if (prev.isZero()) return null;
  return toDecimal(current).minus(prev).dividedBy(prev.abs()).times(100).toNumber();
}

export function formatCompactNumber(value: MoneyInput): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(toDecimal(value).toNumber());
}
