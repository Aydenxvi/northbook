import { Target } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";

import { requireUser, requireUserRecord } from "@/server/dal";
import { db } from "@/server/db";
import { AddGoalButton } from "@/components/goals/add-goal-button";
import { GoalCard, type GoalCardData } from "@/components/goals/goal-card";

export const metadata = { title: "Savings Goals — Northbook" };

export default async function GoalsPage() {
  const user = await requireUser();
  const userRecord = await requireUserRecord();

  const goals = await db
    .selectFrom("savings_goals")
    .selectAll()
    .where("userId", "=", user.id)
    .orderBy("isCompleted", "asc")
    .orderBy("createdAt", "asc")
    .execute();

  const active = goals.filter((g) => !g.isCompleted);
  const completed = goals.filter((g) => g.isCompleted);

  const toCardData = (g: (typeof goals)[number]): GoalCardData => ({
    id: g.id,
    name: g.name,
    description: g.description,
    targetAmount: g.targetAmount,
    savedAmount: g.savedAmount,
    currency: g.currency,
    targetDate: g.targetDate ? g.targetDate.toISOString() : null,
    icon: g.icon,
    color: g.color,
    isCompleted: g.isCompleted,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="PLANNING / 04" title="Savings goals"
        description="Put meaningful milestones on the horizon and make progress visible."
        icon={Target} action={<AddGoalButton defaultCurrency={userRecord.preferredCurrency} />} />

      {goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Target className="size-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">No savings goals yet</p>
            <p className="text-sm text-muted-foreground">
              Create one to start tracking progress toward it.
            </p>
          </div>
          <AddGoalButton defaultCurrency={userRecord.preferredCurrency} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((g) => (
            <GoalCard key={g.id} goal={toCardData(g)} />
          ))}
        </div>
      )}

      {completed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Reached</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.map((g) => (
              <GoalCard key={g.id} goal={toCardData(g)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
