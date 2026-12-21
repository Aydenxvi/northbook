"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { requireUser } from "@/server/dal";
import { toDbString } from "@/lib/money";
import { budgetSchema } from "@/lib/validation/budget";

export type BudgetActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

function revalidateAll() {
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
}

async function assertUsableExpenseCategory(userId: string, categoryId: string) {
  return db
    .selectFrom("categories")
    .select(["id"])
    .where("id", "=", categoryId)
    .where("type", "=", "EXPENSE")
    .where((eb) => eb.or([eb("userId", "=", userId), eb("userId", "is", null)]))
    .executeTakeFirst();
}

/**
 * Sets the budget for a category + month — creating it if none exists yet,
 * or updating the amount if one does. This is a natural upsert on the
 * (userId, categoryId, period) unique constraint rather than a create/edit
 * split, since "the budget for Food & Dining in November" is a single slot.
 */
export async function upsertBudgetAction(
  _prevState: BudgetActionState,
  formData: FormData
): Promise<BudgetActionState> {
  const parsed = budgetSchema.safeParse({
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    currency: formData.get("currency"),
    period: formData.get("period"),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { categoryId, amount, currency, period } = parsed.data;

  const category = await assertUsableExpenseCategory(user.id, categoryId);
  if (!category) {
    return { fieldErrors: { categoryId: ["Category not found."] } };
  }

  await db
    .insertInto("budgets")
    .values({
      id: newId(),
      userId: user.id,
      categoryId,
      amount: toDbString(amount),
      currency,
      period,
    })
    .onConflict((oc) =>
      oc.columns(["userId", "categoryId", "period"]).doUpdateSet({
        amount: toDbString(amount),
        currency,
        updatedAt: new Date(),
      })
    )
    .execute();

  revalidateAll();
  return { success: true };
}

export async function deleteBudgetAction(id: string) {
  const user = await requireUser();

  const result = await db
    .deleteFrom("budgets")
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (result.numDeletedRows === BigInt(0)) {
    return { error: "Budget not found." };
  }

  revalidateAll();
  return { success: true };
}
