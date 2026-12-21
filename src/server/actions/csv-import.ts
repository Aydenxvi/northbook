"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { recomputeAccountBalance } from "@/server/db/balance";
import { requireUser } from "@/server/dal";
import { toDbString } from "@/lib/money";
import {
  validateImportRow,
  type RawImportRow,
  type ImportAccountOption,
  type ImportCategoryOption,
} from "@/lib/csv-transactions";

export interface ImportSummary {
  imported: number;
  failed: number;
  warnings: string[];
  errors: { rowIndex: number; error: string }[];
}

function revalidateAll() {
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
  revalidatePath("/analytics");
  revalidatePath("/reports");
}

/**
 * Re-validates every row server-side against the user's own accounts and
 * categories — the client preview is a convenience, never the source of
 * truth, so a tampered or stale payload can't post to someone else's
 * account or under a category it doesn't own.
 */
export async function importTransactionsAction(rawRows: RawImportRow[]): Promise<ImportSummary> {
  const user = await requireUser();

  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { imported: 0, failed: 0, warnings: [], errors: [{ rowIndex: -1, error: "No rows to import." }] };
  }
  if (rawRows.length > 2000) {
    return {
      imported: 0,
      failed: 0,
      warnings: [],
      errors: [{ rowIndex: -1, error: "Import is limited to 2,000 rows at a time." }],
    };
  }

  const [accountRows, categoryRows] = await Promise.all([
    db
      .selectFrom("finance_accounts")
      .select(["id", "name", "currency"])
      .where("userId", "=", user.id)
      .where("isArchived", "=", false)
      .execute(),
    db
      .selectFrom("categories")
      .select(["id", "name", "type"])
      .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
      .execute(),
  ]);

  const accounts: ImportAccountOption[] = accountRows;
  const categories: ImportCategoryOption[] = categoryRows.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as "INCOME" | "EXPENSE",
  }));

  const errors: { rowIndex: number; error: string }[] = [];
  const warnings: string[] = [];
  const toInsert: {
    rowIndex: number;
    accountId: string;
    categoryId: string | null;
    type: "INCOME" | "EXPENSE";
    amount: string;
    currency: string;
    date: Date;
    merchant: string | null;
    description: string | null;
    notes: string | null;
    tags: string[];
  }[] = [];

  rawRows.forEach((raw, i) => {
    // Server actions receive untrusted serialized data. Check the entire
    // shape before calling string methods inside the shared CSV validator.
    const fields = ["date", "type", "account", "category", "amount", "currency", "merchant", "description", "notes", "tags"] as const;
    if (!raw || typeof raw !== "object" || fields.some((field) =>
      raw[field] !== undefined && (typeof raw[field] !== "string" || raw[field]!.length > 3000)
    )) {
      errors.push({ rowIndex: i, error: "Malformed or oversized CSV row." });
      return;
    }
    const result = validateImportRow(i, raw, accounts, categories);
    if (!result.ok) {
      errors.push({ rowIndex: result.row.rowIndex, error: result.row.error });
      return;
    }
    if (result.row.warning) warnings.push(`Row ${result.row.rowIndex + 1}: ${result.row.warning}`);
    toInsert.push({
      rowIndex: i,
      accountId: result.row.accountId,
      categoryId: result.row.categoryId,
      type: result.row.type,
      amount: result.row.amount,
      currency: result.row.currency,
      date: result.row.date,
      merchant: result.row.merchant,
      description: result.row.description,
      notes: result.row.notes,
      tags: result.row.tags,
    });
  });

  if (toInsert.length === 0) {
    return { imported: 0, failed: errors.length, warnings, errors };
  }

  const affectedAccountIds = [...new Set(toInsert.map((r) => r.accountId))];
  const minDate = new Date(Math.min(...toInsert.map((r) => r.date.getTime())));
  const maxDate = new Date(Math.max(...toInsert.map((r) => r.date.getTime())));

  let imported = 0;
  await db.transaction().execute(async (trx) => {
    // Detect obvious duplicate CSV imports. Comparison is deterministic and
    // includes account, currency, date, type, category, amount and description.
    // Duplicates are skipped rather than silently inflating balances.
    const existingRows = await trx
      .selectFrom("transactions")
      .select(["accountId", "categoryId", "type", "amount", "currency", "date", "merchant", "description"])
      .where("userId", "=", user.id)
      .where("accountId", "in", affectedAccountIds)
      .where("date", ">=", minDate)
      .where("date", "<=", maxDate)
      .where("type", "in", ["INCOME", "EXPENSE"])
      .execute();

    function key(r: {
      accountId: string; categoryId: string | null; type: string; amount: string;
      currency: string; date: Date; merchant: string | null; description: string | null;
    }): string {
      return JSON.stringify([
        r.accountId, r.categoryId, r.type, toDbString(r.amount), r.currency,
        new Date(r.date).toISOString(), r.merchant ?? "", r.description ?? "",
      ]);
    }
    const known = new Set(existingRows.map(key));
    const uniqueRows: typeof toInsert = [];
    for (const row of toInsert) {
      const rowKey = key(row);
      if (known.has(rowKey)) {
        errors.push({ rowIndex: row.rowIndex, error: "Possible duplicate: already in your account or repeated in this CSV." });
        continue;
      }
      known.add(rowKey);
      uniqueRows.push(row);
    }

    if (!uniqueRows.length) return;
    await trx.insertInto("transactions").values(uniqueRows.map((r) => ({
      id: newId(),
      userId: user.id,
      accountId: r.accountId,
      categoryId: r.categoryId,
      type: r.type,
      amount: toDbString(r.amount),
      currency: r.currency,
      date: r.date,
      merchant: r.merchant,
      description: r.description,
      notes: r.notes,
      tags: r.tags,
    }))).execute();

    for (const accountId of [...new Set(uniqueRows.map((r) => r.accountId))].sort()) {
      await recomputeAccountBalance(trx, accountId);
    }
    imported = uniqueRows.length;
  });

  revalidateAll();
  return { imported, failed: errors.length, warnings, errors };
}
