import { sql, type Transaction } from "kysely";

import type { DB } from "./types.generated";
import { toDbString, toDecimal } from "@/lib/money";

/**
 * Recomputes and persists a savings goal's savedAmount from scratch — the
 * sum of every allocation against it (deposits positive, withdrawals
 * negative) — and flips isCompleted accordingly. Same self-healing
 * recompute-rather-than-patch approach as recomputeAccountBalance: no
 * drift to accumulate, since every write re-derives the total from the
 * allocation history itself.
 *
 * Must be called inside the same DB transaction as whatever allocation
 * write (add, delete) changed the history.
 */
export async function recomputeGoalSavedAmount(
  trx: Transaction<DB>,
  goalId: string
): Promise<void> {
  const goal = await trx
    .selectFrom("savings_goals")
    .select(["targetAmount"])
    .where("id", "=", goalId)
    .forNoKeyUpdate()
    .executeTakeFirstOrThrow();

  const result = await trx
    .selectFrom("savings_allocations")
    .select(sql<string>`COALESCE(SUM("amount"), 0)`.as("total"))
    .where("goalId", "=", goalId)
    .executeTakeFirstOrThrow();

  const saved = toDbString(result.total);
  const isCompleted = toDecimal(saved).greaterThanOrEqualTo(toDecimal(goal.targetAmount));

  await trx
    .updateTable("savings_goals")
    .set({
      savedAmount: saved,
      isCompleted,
      updatedAt: new Date(),
    })
    .where("id", "=", goalId)
    .execute();
}
