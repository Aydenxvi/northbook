import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { formatCurrency } from "@/lib/money";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GoalDetailHeader } from "@/components/goals/goal-detail-header";
import { AllocationHistoryRow } from "@/components/goals/allocation-history-row";

export const metadata = { title: "Savings Goal — Northbook" };

export default async function GoalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();

  const goal = await db
    .selectFrom("savings_goals")
    .selectAll()
    .where("id", "=", id)
    .where("userId", "=", user.id)
    .executeTakeFirst();

  if (!goal) {
    notFound();
  }

  const allocations = await db
    .selectFrom("savings_allocations")
    .selectAll()
    .where("goalId", "=", goal.id)
    .orderBy("date", "desc")
    .orderBy("createdAt", "desc")
    .execute();

  const Icon = ICON_MAP[goal.icon] ?? DEFAULT_ICON;
  const target = Number(goal.targetAmount);
  const saved = Number(goal.savedAmount);
  const pct = target > 0 ? (saved / target) * 100 : 0;
  const remaining = Math.max(0, target - saved);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/goals"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Savings Goals
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className="flex size-12 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${goal.color}1a`, color: goal.color }}
          >
            <Icon className="size-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-foreground">{goal.name}</h1>
              {goal.isCompleted && (
                <Badge variant="outline" className="gap-1 text-success">
                  <CheckCircle2 className="size-3" />
                  Reached
                </Badge>
              )}
            </div>
            {goal.description && (
              <p className="text-sm text-muted-foreground">{goal.description}</p>
            )}
            {goal.targetDate && (
              <p className="text-xs text-muted-foreground">
                Target date: {format(new Date(goal.targetDate), "MMMM d, yyyy")}
              </p>
            )}
          </div>
        </div>

        <GoalDetailHeader
          goal={{
            id: goal.id,
            name: goal.name,
            description: goal.description,
            targetAmount: goal.targetAmount,
            currency: goal.currency,
            targetDate: goal.targetDate ? goal.targetDate.toISOString() : null,
            icon: goal.icon,
            color: goal.color,
          }}
        />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <Progress value={Math.min(100, pct)} className="h-2.5" />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {formatCurrency(goal.savedAmount, goal.currency)}
            </span>
            <span className="text-sm text-muted-foreground">
              of {formatCurrency(goal.targetAmount, goal.currency)}
              {!goal.isCompleted && (
                <> &middot; {formatCurrency(remaining, goal.currency)} to go</>
              )}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y divide-border">
          {allocations.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No deposits or withdrawals yet.
            </p>
          ) : (
            allocations.map((a) => (
              <AllocationHistoryRow
                key={a.id}
                allocation={{
                  id: a.id,
                  amount: a.amount,
                  date: a.date.toISOString(),
                  note: a.note,
                  currency: goal.currency,
                }}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
