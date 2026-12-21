import { sql, type Transaction } from "kysely";

import type { DB } from "./types.generated";

/**
 * Recomputes and persists an account's currentBalance from scratch:
 * initialBalance + the signed sum of every posted transaction against it.
 * Recomputing (rather than applying incremental deltas) is deliberately
 * simple and self-healing — there is no drift to accumulate, since every
 * write re-derives the balance from the ledger itself.
 *
 * Must be called inside the same DB transaction as whatever mutation
 * (transaction/transfer create, update, delete, or an edited initial
 * balance) changed the ledger, so balance and ledger never observably
 * disagree. The FOR NO KEY UPDATE lock serializes concurrent recomputations for
 * the same account (a plain SUM would otherwise see a stale snapshot).
 */
export async function recomputeAccountBalance(
  trx: Transaction<DB>,
  accountId: string
): Promise<void> {
  const account = await trx
    .selectFrom("finance_accounts")
    .select(["initialBalance"])
    .where("id", "=", accountId)
    .forNoKeyUpdate()
    .executeTakeFirstOrThrow();

  const signedAmount = sql<string>`
    CASE
      WHEN "type" = 'INCOME' THEN "amount"
      WHEN "type" = 'EXPENSE' THEN -"amount"
      WHEN "type" = 'TRANSFER' AND "transferDirection" = 'OUT' THEN -"amount"
      WHEN "type" = 'TRANSFER' AND "transferDirection" = 'IN' THEN "amount"
      ELSE 0
    END
  `;

  const result = await trx
    .selectFrom("transactions")
    .select(sql<string>`COALESCE(SUM(${signedAmount}), 0)`.as("total"))
    .where("accountId", "=", accountId)
    .executeTakeFirstOrThrow();

  await trx
    .updateTable("finance_accounts")
    .set({
      currentBalance: sql`${account.initialBalance}::numeric + ${result.total}::numeric`,
      updatedAt: new Date(),
    })
    .where("id", "=", accountId)
    .execute();
}
