"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { recomputeGoalSavedAmount } from "@/server/db/goal-balance";
import { requireUser } from "@/server/dal";
import { toDbString, toDecimal } from "@/lib/money";
import { goalSchema, allocationSchema } from "@/lib/validation/goal";

export type GoalActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

function revalidateAll() {
  revalidatePath("/goals");
  revalidatePath("/dashboard");
}

function parseGoalForm(formData: FormData) {
  return goalSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    targetAmount: formData.get("targetAmount"),
    currency: formData.get("currency"),
    targetDate: formData.get("targetDate") || undefined,
    icon: formData.get("icon") || undefined,
    color: formData.get("color"),
  });
}

export async function createGoalAction(
  _prevState: GoalActionState,
  formData: FormData
): Promise<GoalActionState> {
  const parsed = parseGoalForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { name, description, targetAmount, currency, targetDate, icon, color } =
    parsed.data;

  await db
    .insertInto("savings_goals")
    .values({
      id: newId(),
      userId: user.id,
      name,
      description: description ?? null,
      targetAmount: toDbString(targetAmount),
      savedAmount: toDbString(0),
      currency,
      targetDate: targetDate ?? null,
      icon,
      color,
    })
    .execute();

  revalidateAll();
  return { success: true };
}

export async function updateGoalAction(
  _prevState: GoalActionState,
  formData: FormData
): Promise<GoalActionState> {
  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { error: "Missing goal." };
  }

  const parsed = parseGoalForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { name, description, targetAmount, currency, targetDate, icon, color } =
    parsed.data;

  const existing = await db
    .selectFrom("savings_goals")
    .select(["id", "currency"])
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Goal not found." };
  }

  if (currency !== existing.currency) {
    const allocation = await db.selectFrom("savings_allocations")
      .select("id").where("goalId", "=", id).executeTakeFirst();
    if (allocation) {
      return { fieldErrors: { currency: ["Cannot change the currency of a goal with saved allocations. Create a new goal instead."] } };
    }
  }

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("savings_goals")
      .set({
        name,
        description: description ?? null,
        targetAmount: toDbString(targetAmount),
        currency,
        targetDate: targetDate ?? null,
        icon,
        color,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .where("userId", "=", user.id)
      .execute();

    // The target amount may have changed, so isCompleted needs re-checking
    // against the (unchanged) saved amount.
    await recomputeGoalSavedAmount(trx, id);
  });

  revalidateAll();
  return { success: true };
}

export async function deleteGoalAction(id: string) {
  const user = await requireUser();

  // ON DELETE CASCADE on savings_allocations.goalId removes its history.
  const result = await db
    .deleteFrom("savings_goals")
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (result.numDeletedRows === BigInt(0)) {
    return { error: "Goal not found." };
  }

  revalidateAll();
  return { success: true };
}

// ── Allocations (deposits / withdrawals against a goal) ─────────────────

export async function addAllocationAction(
  _prevState: GoalActionState,
  formData: FormData
): Promise<GoalActionState> {
  const parsed = allocationSchema.safeParse({
    goalId: formData.get("goalId"),
    direction: formData.get("direction"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { goalId, direction, amount, date, note } = parsed.data;

  const goal = await db
    .selectFrom("savings_goals")
    .select(["id"])
    .where("id", "=", goalId)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!goal) {
    return { error: "Goal not found." };
  }

  const signedAmount = direction === "WITHDRAW" ? toDecimal(amount).negated() : toDecimal(amount);

  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("savings_allocations")
      .values({
        id: newId(),
        userId: user.id,
        goalId,
        amount: toDbString(signedAmount),
        date,
        note: note ?? null,
      })
      .execute();

    await recomputeGoalSavedAmount(trx, goalId);
  });

  revalidateAll();
  return { success: true };
}

export async function deleteAllocationAction(id: string) {
  const user = await requireUser();

  const existing = await db
    .selectFrom("savings_allocations")
    .select(["id", "goalId"])
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Entry not found." };
  }

  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("savings_allocations").where("id", "=", id).execute();
    await recomputeGoalSavedAmount(trx, existing.goalId);
  });

  revalidateAll();
  return { success: true };
}
