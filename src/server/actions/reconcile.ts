"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { getLedgerAudit } from "@/server/db/audit";
import { recomputeAccountBalance } from "@/server/db/balance";

/** Explicitly user-triggered repair; never changes transaction history. */
export async function reconcileMyBalancesAction(): Promise<{ repaired?: number; error?: string }> {
  const user = await requireUser();
  const audit = await getLedgerAudit(user.id);
  const mismatched = audit.filter((row) => !row.matchesLedger).map((row) => row.id).sort();
  if (mismatched.length === 0) return { repaired: 0 };
  if (mismatched.length > 200) return { error: "Too many mismatched accounts to repair in one request. Contact support." };

  await db.transaction().execute(async (trx) => {
    for (const id of mismatched) {
      // The list is generated on the server from this user's account IDs.
      await recomputeAccountBalance(trx, id);
    }
  });

  for (const route of ["/accounts", "/dashboard", "/analytics", "/reports", "/transactions"]) {
    revalidatePath(route);
  }
  return { repaired: mismatched.length };
}
