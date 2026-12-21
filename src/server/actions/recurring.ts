"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { requireUser } from "@/server/dal";
import { toDbString } from "@/lib/money";
import { recurringSchema } from "@/lib/validation/recurring";
import { runDueRecurringRules } from "@/server/db/recurring";
import { firstScheduledAfter } from "@/lib/recurrence-calendar";

export type RecurringActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

function revalidateAll() {
  revalidatePath("/recurring");
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/reports");
}

async function assertOwnedAccount(userId: string, accountId: string) {
  return db
    .selectFrom("finance_accounts")
    .select(["id", "currency"])
    .where("id", "=", accountId)
    .where("userId", "=", userId)
    .where("isArchived", "=", false)
    .executeTakeFirst();
}

async function assertUsableCategory(
  userId: string,
  categoryId: string,
  type: "INCOME" | "EXPENSE"
) {
  return db
    .selectFrom("categories")
    .select(["id"])
    .where("id", "=", categoryId)
    .where("type", "=", type)
    .where((eb) => eb.or([eb("userId", "=", userId), eb("userId", "is", null)]))
    .executeTakeFirst();
}

function parseRecurringForm(formData: FormData) {
  return recurringSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId") || undefined,
    type: formData.get("type"),
    amount: formData.get("amount"),
    merchant: formData.get("merchant") || undefined,
    description: formData.get("description") || undefined,
    frequency: formData.get("frequency"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate") || undefined,
  });
}

export async function createRecurringAction(
  _prevState: RecurringActionState,
  formData: FormData
): Promise<RecurringActionState> {
  const parsed = parseRecurringForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { accountId, categoryId, type, amount, merchant, description, frequency, startDate, endDate } =
    parsed.data;

  const account = await assertOwnedAccount(user.id, accountId);
  if (!account) {
    return { fieldErrors: { accountId: ["Account not found."] } };
  }
  if (categoryId) {
    const category = await assertUsableCategory(user.id, categoryId, type);
    if (!category) {
      return { fieldErrors: { categoryId: ["Category not found."] } };
    }
  }

  await db
    .insertInto("recurring_rules")
    .values({
      id: newId(),
      userId: user.id,
      accountId,
      categoryId: categoryId ?? null,
      type,
      amount: toDbString(amount),
      currency: account.currency,
      merchant: merchant ?? null,
      description: description ?? null,
      frequency,
      startDate,
      endDate: endDate ?? null,
      nextOccurrence: startDate,
      isActive: true,
    })
    .execute();

  revalidateAll();
  return { success: true };
}

export async function updateRecurringAction(
  _prevState: RecurringActionState,
  formData: FormData
): Promise<RecurringActionState> {
  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { error: "Missing recurring rule." };
  }

  const parsed = parseRecurringForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { accountId, categoryId, type, amount, merchant, description, frequency, startDate, endDate } =
    parsed.data;

  const account = await assertOwnedAccount(user.id, accountId);
  if (!account) {
    return { fieldErrors: { accountId: ["Active account not found."] } };
  }
  if (categoryId) {
    const category = await assertUsableCategory(user.id, categoryId, type);
    if (!category) {
      return { fieldErrors: { categoryId: ["Category not found."] } };
    }
  }

  const outcome = await db.transaction().execute(async (trx) => {
    const existing = await trx
      .selectFrom("recurring_rules")
      .select(["id", "startDate", "frequency", "nextOccurrence", "lastGeneratedAt", "isActive"])
      .where("id", "=", id)
      .where("userId", "=", user.id)
      .forUpdate()
      .executeTakeFirst();
    if (!existing) return { error: "Recurring rule not found." };

    // A schedule edit must recalculate the cursor, otherwise changing the
    // day or frequency keeps posting according to the previous calendar.
    const scheduleChanged = frequency !== existing.frequency || startDate.getTime() !== existing.startDate.getTime();
    const nextOccurrence = scheduleChanged
      ? (existing.lastGeneratedAt ? firstScheduledAfter(startDate, existing.lastGeneratedAt, frequency) : startDate)
      : existing.nextOccurrence;

    await trx
      .updateTable("recurring_rules")
      .set({
        accountId,
        categoryId: categoryId ?? null,
        type,
        amount: toDbString(amount),
        currency: account.currency,
        merchant: merchant ?? null,
        description: description ?? null,
        frequency,
        startDate,
        endDate: endDate ?? null,
        nextOccurrence,
        isActive: endDate && nextOccurrence > endDate ? false : existing.isActive,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .where("userId", "=", user.id)
      .execute();
    return { success: true };
  });
  if ("error" in outcome) return outcome;

  revalidateAll();
  return { success: true };
}

export async function deleteRecurringAction(id: string) {
  const user = await requireUser();

  const result = await db
    .deleteFrom("recurring_rules")
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (result.numDeletedRows === BigInt(0)) {
    return { error: "Recurring rule not found." };
  }

  revalidateAll();
  return { success: true };
}

async function setActive(id: string, isActive: boolean) {
  const user = await requireUser();

  if (isActive) {
    const validAccount = await db.selectFrom("recurring_rules")
      .innerJoin("finance_accounts", "finance_accounts.id", "recurring_rules.accountId")
      .select("recurring_rules.id")
      .where("recurring_rules.id", "=", id)
      .where("recurring_rules.userId", "=", user.id)
      .where("finance_accounts.isArchived", "=", false)
      .executeTakeFirst();
    if (!validAccount) return { error: "Unarchive the account before resuming this schedule." };
  }

  const result = await db
    .updateTable("recurring_rules")
    .set({ isActive, updatedAt: new Date() })
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (result.numUpdatedRows === BigInt(0)) {
    return { error: "Recurring rule not found." };
  }

  revalidateAll();
  return { success: true };
}

export async function pauseRecurringAction(id: string) {
  return setActive(id, false);
}

export async function resumeRecurringAction(id: string) {
  return setActive(id, true);
}

export async function runDueRecurringAction() {
  const user = await requireUser();
  const result = await runDueRecurringRules(user.id);
  revalidateAll();
  return result;
}
