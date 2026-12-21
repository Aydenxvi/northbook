import { sql } from "kysely";
import { addMoney, toDecimal } from "@/lib/money";
import { db } from "@/server/db";

export interface LedgerAuditRow {
  id: string;
  name: string;
  currency: string;
  currentBalance: string;
  expectedBalance: string;
  matchesLedger: boolean;
}

/** A read-only, per-user reconciliation performed in one database snapshot. */
export async function getLedgerAudit(userId: string): Promise<LedgerAuditRow[]> {
  const change = sql<string>`COALESCE(SUM(CASE
    WHEN "t"."type" = 'INCOME' THEN "t"."amount"
    WHEN "t"."type" = 'EXPENSE' THEN -"t"."amount"
    WHEN "t"."type" = 'TRANSFER' AND "t"."transferDirection" = 'OUT' THEN -"t"."amount"
    WHEN "t"."type" = 'TRANSFER' AND "t"."transferDirection" = 'IN' THEN "t"."amount"
    ELSE 0 END), 0)`;
  const rows = await db.selectFrom("finance_accounts as a")
    .leftJoin("transactions as t", "t.accountId", "a.id")
    .select([
      "a.id as id", "a.name as name", "a.currency as currency",
      "a.initialBalance as initialBalance", "a.currentBalance as currentBalance",
      change.as("ledgerDelta"),
    ])
    .where("a.userId", "=", userId)
    .groupBy(["a.id", "a.name", "a.currency", "a.initialBalance", "a.currentBalance"])
    .orderBy("a.name", "asc")
    .execute();

  return rows.map((row) => {
    const expected = addMoney(row.initialBalance, row.ledgerDelta);
    return {
      id: row.id,
      name: row.name,
      currency: row.currency,
      currentBalance: row.currentBalance,
      expectedBalance: expected.toFixed(4),
      matchesLedger: toDecimal(row.currentBalance).equals(expected),
    };
  });
}
