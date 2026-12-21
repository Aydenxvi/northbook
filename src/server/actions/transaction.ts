"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { recomputeAccountBalance } from "@/server/db/balance";
import { requireUser } from "@/server/dal";
import { toDecimal, toDbString } from "@/lib/money";
import {
  transactionSchema,
  transferSchema,
  parseTags,
} from "@/lib/validation/transaction";

export type TransactionActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

function revalidateAll() {
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
  revalidatePath("/analytics");
  revalidatePath("/reports");
}

function parseTransactionForm(formData: FormData) {
  return transactionSchema.safeParse({
    type: formData.get("type"),
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId") || undefined,
    amount: formData.get("amount"),
    date: formData.get("date"),
    merchant: formData.get("merchant") || undefined,
    description: formData.get("description") || undefined,
    notes: formData.get("notes") || undefined,
    tags: formData.get("tags") || undefined,
  });
}

async function assertOwnedAccount(userId: string, accountId: string) {
  return db
    .selectFrom("finance_accounts")
    .select(["id", "currency"])
    .where("isArchived", "=", false)
    .where("id", "=", accountId)
    .where("userId", "=", userId)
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

export async function createTransactionAction(
  _prevState: TransactionActionState,
  formData: FormData
): Promise<TransactionActionState> {
  const parsed = parseTransactionForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { type, accountId, categoryId, amount, date, merchant, description, notes, tags } =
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

  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("transactions")
      .values({
        id: newId(),
        userId: user.id,
        accountId,
        categoryId: categoryId ?? null,
        type,
        amount: toDbString(amount),
        currency: account.currency,
        date,
        merchant: merchant ?? null,
        description: description ?? null,
        notes: notes ?? null,
        tags: parseTags(tags),
      })
      .execute();

    await recomputeAccountBalance(trx, accountId);
  });

  revalidateAll();
  return { success: true };
}

export async function updateTransactionAction(
  _prevState: TransactionActionState,
  formData: FormData
): Promise<TransactionActionState> {
  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { error: "Missing transaction." };
  }

  const parsed = parseTransactionForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { type, accountId, categoryId, amount, date, merchant, description, notes, tags } =
    parsed.data;

  const existing = await db
    .selectFrom("transactions")
    .select(["id", "accountId", "transferId"])
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Transaction not found." };
  }
  if (existing.transferId) {
    return { error: "This is a transfer leg — edit the transfer instead." };
  }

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

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("transactions")
      .set({
        accountId,
        categoryId: categoryId ?? null,
        type,
        amount: toDbString(amount),
        currency: account.currency,
        date,
        merchant: merchant ?? null,
        description: description ?? null,
        notes: notes ?? null,
        tags: parseTags(tags),
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .where("userId", "=", user.id)
      .execute();

    for (const affectedId of [...new Set([accountId, existing.accountId])].sort()) {
      await recomputeAccountBalance(trx, affectedId);
    }
  });

  revalidateAll();
  return { success: true };
}

export async function deleteTransactionAction(id: string) {
  const user = await requireUser();

  const existing = await db
    .selectFrom("transactions")
    .select(["id", "accountId", "transferId"])
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Transaction not found." };
  }

  if (existing.transferId) {
    return deleteTransferAction(existing.transferId);
  }

  await db.transaction().execute(async (trx) => {
    await trx
      .deleteFrom("transactions")
      .where("id", "=", id)
      .where("userId", "=", user.id)
      .execute();

    await recomputeAccountBalance(trx, existing.accountId);
  });

  revalidateAll();
  return { success: true };
}

// ── Transfers ──────────────────────────────────────────────────────────

function parseTransferForm(formData: FormData) {
  return transferSchema.safeParse({
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
    fromAmount: formData.get("fromAmount"),
    toAmount: formData.get("toAmount") || undefined,
    date: formData.get("date"),
    description: formData.get("description") || undefined,
  });
}

export async function createTransferAction(
  _prevState: TransactionActionState,
  formData: FormData
): Promise<TransactionActionState> {
  const parsed = parseTransferForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { fromAccountId, toAccountId, fromAmount, toAmount, date, description } =
    parsed.data;

  const fromAccount = await assertOwnedAccount(user.id, fromAccountId);
  const toAccount = await assertOwnedAccount(user.id, toAccountId);
  if (!fromAccount) {
    return { fieldErrors: { fromAccountId: ["Account not found."] } };
  }
  if (!toAccount) {
    return { fieldErrors: { toAccountId: ["Account not found."] } };
  }

  const sameCurrency = fromAccount.currency === toAccount.currency;
  if (!sameCurrency && !toAmount) {
    return {
      fieldErrors: {
        toAmount: [
          `Enter the amount received in ${toAccount.currency} — these accounts use different currencies.`,
        ],
      },
    };
  }

  const resolvedToAmount = sameCurrency ? fromAmount : (toAmount as string);
  const exchangeRate = toDecimal(resolvedToAmount).dividedBy(toDecimal(fromAmount));

  await db.transaction().execute(async (trx) => {
    const transferId = newId();
    const transferGroupId = newId();

    await trx
      .insertInto("transfers")
      .values({
        id: transferId,
        userId: user.id,
        fromAccountId,
        toAccountId,
        fromAmount: toDbString(fromAmount),
        fromCurrency: fromAccount.currency,
        toAmount: toDbString(resolvedToAmount),
        toCurrency: toAccount.currency,
        exchangeRate: exchangeRate.toFixed(8),
        date,
        description: description ?? null,
      })
      .execute();

    await trx
      .insertInto("transactions")
      .values([
        {
          id: newId(),
          userId: user.id,
          accountId: fromAccountId,
          categoryId: null,
          type: "TRANSFER",
          amount: toDbString(fromAmount),
          currency: fromAccount.currency,
          date,
          description: description ?? null,
          transferGroupId,
          transferDirection: "OUT",
          transferId,
        },
        {
          id: newId(),
          userId: user.id,
          accountId: toAccountId,
          categoryId: null,
          type: "TRANSFER",
          amount: toDbString(resolvedToAmount),
          currency: toAccount.currency,
          date,
          description: description ?? null,
          transferGroupId,
          transferDirection: "IN",
          transferId,
        },
      ])
      .execute();

    for (const affectedId of [fromAccountId, toAccountId].sort()) {
      await recomputeAccountBalance(trx, affectedId);
    }
  });

  revalidateAll();
  return { success: true };
}

export async function updateTransferAction(
  _prevState: TransactionActionState,
  formData: FormData
): Promise<TransactionActionState> {
  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { error: "Missing transfer." };
  }

  const parsed = parseTransferForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();
  const { fromAccountId, toAccountId, fromAmount, toAmount, date, description } =
    parsed.data;

  const existing = await db
    .selectFrom("transfers")
    .select(["id", "fromAccountId", "toAccountId"])
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Transfer not found." };
  }

  const fromAccount = await assertOwnedAccount(user.id, fromAccountId);
  const toAccount = await assertOwnedAccount(user.id, toAccountId);
  if (!fromAccount) {
    return { fieldErrors: { fromAccountId: ["Account not found."] } };
  }
  if (!toAccount) {
    return { fieldErrors: { toAccountId: ["Account not found."] } };
  }

  const sameCurrency = fromAccount.currency === toAccount.currency;
  if (!sameCurrency && !toAmount) {
    return {
      fieldErrors: {
        toAmount: [
          `Enter the amount received in ${toAccount.currency} — these accounts use different currencies.`,
        ],
      },
    };
  }

  const resolvedToAmount = sameCurrency ? fromAmount : (toAmount as string);
  const exchangeRate = toDecimal(resolvedToAmount).dividedBy(toDecimal(fromAmount));

  const affectedAccounts = new Set([
    existing.fromAccountId,
    existing.toAccountId,
    fromAccountId,
    toAccountId,
  ]);

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("transfers")
      .set({
        fromAccountId,
        toAccountId,
        fromAmount: toDbString(fromAmount),
        fromCurrency: fromAccount.currency,
        toAmount: toDbString(resolvedToAmount),
        toCurrency: toAccount.currency,
        exchangeRate: exchangeRate.toFixed(8),
        date,
        description: description ?? null,
      })
      .where("id", "=", id)
      .execute();

    await trx
      .updateTable("transactions")
      .set({
        accountId: fromAccountId,
        amount: toDbString(fromAmount),
        currency: fromAccount.currency,
        date,
        description: description ?? null,
        updatedAt: new Date(),
      })
      .where("transferId", "=", id)
      .where("transferDirection", "=", "OUT")
      .execute();

    await trx
      .updateTable("transactions")
      .set({
        accountId: toAccountId,
        amount: toDbString(resolvedToAmount),
        currency: toAccount.currency,
        date,
        description: description ?? null,
        updatedAt: new Date(),
      })
      .where("transferId", "=", id)
      .where("transferDirection", "=", "IN")
      .execute();

    for (const accountId of [...affectedAccounts].sort()) {
      await recomputeAccountBalance(trx, accountId);
    }
  });

  revalidateAll();
  return { success: true };
}

export async function deleteTransferAction(transferId: string) {
  const user = await requireUser();

  const existing = await db
    .selectFrom("transfers")
    .select(["id", "fromAccountId", "toAccountId"])
    .where("id", "=", transferId)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!existing) {
    return { error: "Transfer not found." };
  }

  await db.transaction().execute(async (trx) => {
    // ON DELETE CASCADE on transactions.transferId removes both legs.
    await trx.deleteFrom("transfers").where("id", "=", transferId).execute();
    for (const accountId of [existing.fromAccountId, existing.toAccountId].sort()) {
      await recomputeAccountBalance(trx, accountId);
    }
  });

  revalidateAll();
  return { success: true };
}
