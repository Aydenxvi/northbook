import { NextResponse } from "next/server";

import { validCronAuthorization } from "@/lib/cron-auth";
import { db } from "@/server/db";
import { runDueRecurringRules } from "@/server/db/recurring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Optional scheduler hook. Inert until an administrator explicitly sets
 * CRON_SECRET and configures an external scheduler to call this endpoint.
 * Never accept tokens in query strings or return financial/user data.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) {
    return NextResponse.json({ error: "Scheduler not configured" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  if (!validCronAuthorization(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const now = new Date();
  const maxUsers = 50;
  try {
    const dueUsers = await db
      .selectFrom("recurring_rules")
      .innerJoin("finance_accounts", "finance_accounts.id", "recurring_rules.accountId")
      .innerJoin("users", "users.id", "recurring_rules.userId")
      .select("recurring_rules.userId as userId")
      .distinct()
      .where("recurring_rules.isActive", "=", true)
      .where("recurring_rules.nextOccurrence", "<=", now)
      .where("finance_accounts.isArchived", "=", false)
      .where("users.isDemo", "=", false)
      .orderBy("recurring_rules.userId", "asc")
      .limit(maxUsers + 1)
      .execute();

    let generated = 0;
    let rulesProcessed = 0;
    for (const { userId } of dueUsers.slice(0, maxUsers)) {
      const result = await runDueRecurringRules(userId, now);
      generated += result.generated;
      rulesProcessed += result.rulesProcessed;
    }
    return NextResponse.json(
      { generated, rulesProcessed, usersProcessed: Math.min(dueUsers.length, maxUsers), hasMoreDueUsers: dueUsers.length > maxUsers },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Recurring job failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
