import { advanceByFrequency } from "@/lib/recurrence-calendar";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { recomputeAccountBalance } from "@/server/db/balance";

/** Caps how many missed occurrences a single run will catch up on a rule
 * that's gone unrun for a long time, so one click can't generate an
 * unbounded backlog of transactions in a single request. */
const MAX_CATCH_UP_PER_RULE = 36;


/**
 * Posts every transaction a user's active recurring rules have come due
 * for (nextOccurrence <= now), advancing each rule's nextOccurrence as it
 * goes, and deactivating a rule once it passes its endDate. Idempotent per
 * occurrence: each posted transaction carries (recurringRuleId,
 * recurringForDate), which is unique in the schema, so re-running this
 * never double-posts an occurrence already generated.
 *
 * This is triggered manually (a "Run due now" button) rather than by a
 * background cron, since this project has no scheduler process — see the
 * README for that limitation.
 */
export async function runDueRecurringRules(
  userId: string,
  now: Date = new Date()
): Promise<{ generated: number; rulesProcessed: number }> {
  const rules = await db
    .selectFrom("recurring_rules")
    .innerJoin("finance_accounts", "finance_accounts.id", "recurring_rules.accountId")
    .selectAll("recurring_rules")
    .where("recurring_rules.userId", "=", userId)
    .where("recurring_rules.isActive", "=", true)
    .where("recurring_rules.nextOccurrence", "<=", now)
    .where("finance_accounts.isArchived", "=", false)
    .execute();

  let generated = 0;
  let rulesProcessed = 0;

  for (const candidate of rules) {
    // Lock each rule. Two simultaneous manual runs cannot both advance the
    // same schedule or post the same occurrence. The lock is held until the
    // balance recomputations and new cursor are committed together.
    const result = await db.transaction().execute(async (trx) => {
      const rule = await trx.selectFrom("recurring_rules")
        .selectAll()
        .where("id", "=", candidate.id)
        .where("userId", "=", userId)
        .where("isActive", "=", true)
        .where("nextOccurrence", "<=", now)
        .forUpdate()
        .skipLocked()
        .executeTakeFirst();
      if (!rule) return { generated: 0, processed: false };

      // Legacy archives may still have active rules from older releases.
      // Never post another transaction to an archived account.
      const account = await trx.selectFrom("finance_accounts")
        .select("isArchived")
        .where("id", "=", rule.accountId)
        .where("userId", "=", userId)
        .executeTakeFirst();
      if (!account || account.isArchived) {
        await trx.updateTable("recurring_rules")
          .set({ isActive: false, updatedAt: new Date() })
          .where("id", "=", rule.id)
          .execute();
        return { generated: 0, processed: true };
      }

      let occurrence = rule.nextOccurrence;
      let lastGenerated: Date | null = null;
      let count = 0;
      let steps = 0;
      let deactivate = false;

      while (occurrence <= now && steps < MAX_CATCH_UP_PER_RULE) {
        if (rule.endDate && occurrence > rule.endDate) {
          deactivate = true;
          break;
        }
        const inserted = await trx.insertInto("transactions").values({
          id: newId(), userId, accountId: rule.accountId,
          categoryId: rule.categoryId, type: rule.type,
          amount: rule.amount, currency: rule.currency, date: occurrence,
          merchant: rule.merchant, description: rule.description,
          recurringRuleId: rule.id, recurringForDate: occurrence,
        }).onConflict((oc) => oc.columns(["recurringRuleId", "recurringForDate"]).doNothing())
          .executeTakeFirst();

        if ((inserted.numInsertedOrUpdatedRows ?? 0n) > 0n) {
          count++;
        }
        lastGenerated = occurrence;
        occurrence = advanceByFrequency(occurrence, rule.frequency, rule.startDate);
        steps++;
      }

      if (rule.endDate && occurrence > rule.endDate) deactivate = true;
      if (count > 0) await recomputeAccountBalance(trx, rule.accountId);

      await trx.updateTable("recurring_rules").set({
        nextOccurrence: occurrence,
        lastGeneratedAt: lastGenerated ?? rule.lastGeneratedAt,
        isActive: deactivate ? false : rule.isActive,
        updatedAt: new Date(),
      }).where("id", "=", rule.id).execute();
      return { generated: count, processed: true };
    });
    generated += result.generated;
    if (result.processed) rulesProcessed++;
  }

  return { generated, rulesProcessed };
}
