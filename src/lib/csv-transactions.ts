import { parseTags } from "@/lib/validation/transaction";
import { normalizeMoneyInput, parseCalendarDate } from "@/lib/finance-guards";

/**
 * Shared between the client-side import preview and the server action that
 * commits it, so a row that previews as valid is guaranteed to import the
 * same way — no second, divergent copy of the validation rules.
 */

export const IMPORT_CSV_HEADERS = [
  "date",
  "type",
  "account",
  "category",
  "amount",
  "merchant",
  "description",
  "notes",
  "tags",
] as const;

export const EXPORT_CSV_HEADERS = [
  "date",
  "type",
  "account",
  "category",
  "amount",
  "currency",
  "merchant",
  "description",
  "notes",
  "tags",
] as const;

export interface RawImportRow {
  date?: string;
  type?: string;
  account?: string;
  category?: string;
  amount?: string;
  currency?: string;
  merchant?: string;
  description?: string;
  notes?: string;
  tags?: string;
}

export interface ImportAccountOption {
  id: string;
  name: string;
  currency: string;
}

export interface ImportCategoryOption {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
}

export interface ValidatedImportRow {
  rowIndex: number;
  accountId: string;
  accountName: string;
  currency: string;
  categoryId: string | null;
  type: "INCOME" | "EXPENSE";
  /** Decimal string, not yet normalized to NUMERIC(18,4) precision. */
  amount: string;
  date: Date;
  merchant: string | null;
  description: string | null;
  notes: string | null;
  tags: string[];
  /** Set when the row is importable but something was silently adjusted. */
  warning?: string;
}

export interface InvalidImportRow {
  rowIndex: number;
  raw: RawImportRow;
  error: string;
}

export type ImportRowResult =
  | { ok: true; row: ValidatedImportRow }
  | { ok: false; row: InvalidImportRow };

const MAX_MERCHANT_LEN = 120;
const MAX_DESCRIPTION_LEN = 300;
const MAX_NOTES_LEN = 1000;

export function validateImportRow(
  rowIndex: number,
  raw: RawImportRow,
  accounts: ImportAccountOption[],
  categories: ImportCategoryOption[]
): ImportRowResult {
  const fail = (error: string): ImportRowResult => ({ ok: false, row: { rowIndex, raw, error } });

  const dateText = (raw.date ?? "").trim();
  if (!dateText) return fail("Missing date.");
  const date = parseCalendarDate(dateText);
  if (!date) return fail(`Date must be a real YYYY-MM-DD date, got "${dateText}".`);

  const typeText = (raw.type ?? "").trim().toUpperCase();
  if (typeText !== "INCOME" && typeText !== "EXPENSE") {
    return fail(`Type must be INCOME or EXPENSE, got "${raw.type ?? ""}".`);
  }
  const type = typeText as "INCOME" | "EXPENSE";

  const accountText = (raw.account ?? "").trim();
  if (!accountText) return fail("Missing account.");
  const matches = accounts.filter((a) => a.name.toLowerCase() === accountText.toLowerCase());
  const currencyHint = raw.currency?.trim().toUpperCase();
  const matchingAccounts = currencyHint ? matches.filter((a) => a.currency === currencyHint) : matches;
  if (matches.length === 0) return fail(`Account "${accountText}" not found.`);
  if (matchingAccounts.length > 1) return fail(`Account "${accountText}" is ambiguous; give accounts unique names before importing.`);
  const account = matchingAccounts[0];
  if (!account) return fail(`No "${accountText}" account uses currency ${currencyHint}.`);

  const amountText = (raw.amount ?? "").trim();
  const amountValue = normalizeMoneyInput(amountText);
  if (amountValue === null) {
    return fail(`Amount must be positive, at most 1 trillion, with no more than 4 decimal places: "${raw.amount ?? ""}".`);
  }
  if (raw.currency && raw.currency.trim().toUpperCase() !== account.currency) {
    return fail(`Currency "${raw.currency}" does not match account currency ${account.currency}.`);
  }

  let categoryId: string | null = null;
  let warning: string | undefined;
  const categoryText = (raw.category ?? "").trim();
  if (categoryText) {
    const category = categories.find(
      (c) => c.type === type && c.name.toLowerCase() === categoryText.toLowerCase()
    );
    if (category) categoryId = category.id;
    else warning = `Category "${categoryText}" not found — imported without a category.`;
  }

  const merchant = (raw.merchant ?? "").trim().slice(0, MAX_MERCHANT_LEN) || null;
  const description = (raw.description ?? "").trim().slice(0, MAX_DESCRIPTION_LEN) || null;
  const notes = (raw.notes ?? "").trim().slice(0, MAX_NOTES_LEN) || null;
  const tags = parseTags(raw.tags);

  return {
    ok: true,
    row: {
      rowIndex,
      accountId: account.id,
      accountName: account.name,
      currency: account.currency,
      categoryId,
      type,
      amount: amountValue,
      date,
      merchant,
      description,
      notes,
      tags,
      warning,
    },
  };
}

/** A starter CSV new users can fill in and re-upload. */
export function buildImportTemplateCsv(): string {
  const header = IMPORT_CSV_HEADERS.join(",");
  const example =
    '2026-01-15,EXPENSE,Main Checking,Food & Dining,24.50,Corner Bistro,Lunch with a friend,,"lunch,friends"';
  return `${header}\n${example}\n`;
}
