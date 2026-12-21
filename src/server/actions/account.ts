"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { recomputeAccountBalance } from "@/server/db/balance";
import { requireUser } from "@/server/dal";
import { toDbString } from "@/lib/money";
import { accountSchema } from "@/lib/validation/account";

export type AccountActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

function parseAccountForm(formData: FormData) {
  return accountSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    currency: formData.get("currency"),
    initialBalance: formData.get("initialBalance"),
    icon: formData.get("icon") || undefined,
    color: formData.get("color"),
  });
}

export async function createAccountAction(
  _prevState: AccountActionState,
  formData: FormData
): Promise<AccountActionState> {
  const parsed = parseAccountForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { name, type, currency, initialBalance, icon, color } = parsed.data;
  const balance = toDbString(initialBalance);

  await db
    .insertInto("finance_accounts")
    .values({
      id: newId(),
      userId: user.id,
      name,
      type,
      currency,
      initialBalance: balance,
      currentBalance: balance,
      icon,
      color,
    })
    .execute();

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/reports");
  return { success: true };
}

export async function updateAccountAction(
  _prevState: AccountActionState,
  formData: FormData
): Promise<AccountActionState> {
  const accountId = formData.get("accountId");
  if (typeof accountId !== "string" || !accountId) {
    return { error: "Missing account." };
  }

  const parsed = parseAccountForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { name, type, currency, initialBalance, icon, color } = parsed.data;

  const existing = await db
    .selectFrom("finance_accounts")
    .select(["id", "initialBalance", "currency"])
    .where("id", "=", accountId)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Account not found." };
  }

  // Currency is part of the ledger's meaning. Never relabel existing
  // transactions/transfers or scheduled entries without a conversion.
  if (currency !== existing.currency) {
    const [transaction, recurring] = await Promise.all([
      db.selectFrom("transactions").select("id").where("accountId", "=", accountId).executeTakeFirst(),
      db.selectFrom("recurring_rules").select("id").where("accountId", "=", accountId).executeTakeFirst(),
    ]);
    if (transaction || recurring) {
      return {
        fieldErrors: {
          currency: ["This account has transactions or recurring rules. Create a new account in the other currency and transfer funds instead."],
        },
      };
    }
  }

  const newInitialBalance = toDbString(initialBalance);
  const balanceChanged = existing.initialBalance !== newInitialBalance;

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("finance_accounts")
      .set({
        name,
        type,
        currency,
        initialBalance: newInitialBalance,
        icon,
        color,
        updatedAt: new Date(),
      })
      .where("id", "=", accountId)
      .where("userId", "=", user.id)
      .execute();

    if (balanceChanged) {
      await recomputeAccountBalance(trx, accountId);
    }
  });

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/reports");
  return { success: true };
}

async function setArchived(accountId: string, isArchived: boolean) {
  const user = await requireUser();

  const result = await db.transaction().execute(async (trx) => {
    const updated = await trx
      .updateTable("finance_accounts")
      .set({ isArchived, updatedAt: new Date() })
      .where("id", "=", accountId)
      .where("userId", "=", user.id)
      .executeTakeFirst();
    if (updated.numUpdatedRows === BigInt(0)) return { error: "Account not found." };
    if (isArchived) {
      // Already-posted payments remain intact; future runs must be resumed
      // deliberately after unarchiving the account.
      await trx.updateTable("recurring_rules")
        .set({ isActive: false, updatedAt: new Date() })
        .where("accountId", "=", accountId)
        .where("userId", "=", user.id)
        .where("isActive", "=", true)
        .execute();
    }
    return { success: true };
  });
  if ("error" in result) return result;

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/reports");
  revalidatePath("/recurring");
  return { success: true };
}

export async function archiveAccountAction(accountId: string) {
  return setArchived(accountId, true);
}

export async function unarchiveAccountAction(accountId: string) {
  return setArchived(accountId, false);
}
