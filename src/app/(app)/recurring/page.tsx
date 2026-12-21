import { Repeat } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { AddRecurringButton } from "@/components/recurring/add-recurring-button";
import { RunDueButton } from "@/components/recurring/run-due-button";
import { RecurringRow, type RecurringRowData } from "@/components/recurring/recurring-row";
import { UpcomingOutlook } from "@/components/recurring/upcoming-outlook";
import { RecurringCalendar } from "@/components/recurring/recurring-calendar";
import { format } from "date-fns";
import { previewRecurring } from "@/lib/recurring-preview";

export const metadata = { title: "Recurring — Northbook" };

export default async function RecurringPage() {
  const user = await requireUser();

  const [rules, accounts, categories] = await Promise.all([
    db
      .selectFrom("recurring_rules")
      .innerJoin("finance_accounts", "finance_accounts.id", "recurring_rules.accountId")
      .leftJoin("categories", "categories.id", "recurring_rules.categoryId")
      .select([
        "recurring_rules.id as id",
        "recurring_rules.accountId as accountId",
        "finance_accounts.name as accountName",
        "finance_accounts.isArchived as accountArchived",
        "recurring_rules.categoryId as categoryId",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
        "categories.color as categoryColor",
        "recurring_rules.type as type",
        "recurring_rules.amount as amount",
        "recurring_rules.currency as currency",
        "recurring_rules.merchant as merchant",
        "recurring_rules.description as description",
        "recurring_rules.frequency as frequency",
        "recurring_rules.startDate as startDate",
        "recurring_rules.endDate as endDate",
        "recurring_rules.nextOccurrence as nextOccurrence",
        "recurring_rules.isActive as isActive",
      ])
      .where("recurring_rules.userId", "=", user.id)
      .orderBy("recurring_rules.isActive", "desc")
      .orderBy("recurring_rules.nextOccurrence", "asc")
      .execute(),
    db
      .selectFrom("finance_accounts")
      .select(["id", "name", "currency"])
      .where("userId", "=", user.id)
      .where("isArchived", "=", false)
      .orderBy("createdAt", "asc")
      .execute(),
    db
      .selectFrom("categories")
      .select(["id", "name", "type"])
      .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
      .orderBy("name", "asc")
      .execute(),
  ]);

  const now = new Date();
  const dueCount = rules.filter((r) => r.isActive && !r.accountArchived && r.nextOccurrence <= now).length;

  const preview = previewRecurring(rules.map((rule) => ({
    id: rule.id,
    isActive: rule.isActive && !rule.accountArchived,
    type: rule.type as "INCOME" | "EXPENSE",
    amount: rule.amount,
    currency: rule.currency,
    merchant: rule.merchant,
    description: rule.description,
    accountName: rule.accountName,
    frequency: rule.frequency,
    startDate: rule.startDate,
    nextOccurrence: rule.nextOccurrence,
    endDate: rule.endDate,
  })), now);

  const rows: RecurringRowData[] = rules.map((r) => ({
    id: r.id,
    accountId: r.accountId,
    accountName: r.accountName,
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    categoryIcon: r.categoryIcon,
    categoryColor: r.categoryColor,
    // recurring_rules.type shares its DB enum with transactions.type
    // (which also allows TRANSFER), but recurring rules are always
    // created as INCOME or EXPENSE — see recurringSchema.
    type: r.type as "INCOME" | "EXPENSE",
    amount: r.amount,
    currency: r.currency,
    merchant: r.merchant,
    description: r.description,
    frequency: r.frequency,
    startDate: r.startDate.toISOString(),
    endDate: r.endDate ? r.endDate.toISOString() : null,
    nextOccurrence: r.nextOccurrence.toISOString(),
    isActive: r.isActive,
    accountArchived: r.accountArchived,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="AUTOMATION / 05" title="Recurring activity"
        description="Keep predictable payments on your radar."
        icon={Repeat} action={<div className="flex items-center gap-2"><RunDueButton dueCount={dueCount} />
        <AddRecurringButton accounts={accounts} categories={categories} /></div>} />

      <p className="text-xs text-muted-foreground">
        Scheduled entries are posted using &quot;Run due now&quot;, or automatically if the server administrator
        has configured the optional protected scheduler. The forecast does not post transactions.
        Every occurrence is idempotent, so repeated runs cannot post it twice.
      </p>

      <UpcomingOutlook entries={preview} dueCount={dueCount} />

      <RecurringCalendar entries={preview.map((entry) => ({ ...entry, calendarDay: format(entry.date, "yyyy-MM-dd") }))} today={format(now, "yyyy-MM-dd")} />

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Repeat className="size-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">No recurring rules yet</p>
            <p className="text-sm text-muted-foreground">
              Set up rent, a subscription, or your salary, then post due entries when you choose.
            </p>
          </div>
          <AddRecurringButton accounts={accounts} categories={categories} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <RecurringRow key={r.id} rule={r} accounts={accounts} categories={categories} />
          ))}
        </div>
      )}
    </div>
  );
}
