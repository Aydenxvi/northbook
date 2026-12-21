"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { format, isPast } from "date-fns";
import { MoreVertical, Pencil, Trash2, Plus, Minus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { deleteGoalAction } from "@/server/actions/goal";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { formatCurrency } from "@/lib/money";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { GoalFormDialog, type GoalFormValues } from "@/components/goals/goal-form-dialog";
import { AllocationDialog } from "@/components/goals/allocation-dialog";

export interface GoalCardData {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  savedAmount: string;
  currency: string;
  targetDate: string | null;
  icon: string;
  color: string;
  isCompleted: boolean;
}

export function GoalCard({ goal }: { goal: GoalCardData }) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocDirection, setAllocDirection] = useState<"DEPOSIT" | "WITHDRAW">("DEPOSIT");
  const [pending, startTransition] = useTransition();

  const Icon = ICON_MAP[goal.icon] ?? DEFAULT_ICON;
  const target = Number(goal.targetAmount);
  const saved = Number(goal.savedAmount);
  const pct = target > 0 ? (saved / target) * 100 : 0;
  const remaining = Math.max(0, target - saved);
  const overdue = goal.targetDate && !goal.isCompleted && isPast(new Date(goal.targetDate));

  const formValues: GoalFormValues = {
    id: goal.id,
    name: goal.name,
    description: goal.description,
    targetAmount: goal.targetAmount,
    currency: goal.currency,
    targetDate: goal.targetDate,
    icon: goal.icon,
    color: goal.color,
  };

  function openAllocation(direction: "DEPOSIT" | "WITHDRAW") {
    setAllocDirection(direction);
    setAllocOpen(true);
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteGoalAction(goal.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success("Goal deleted");
      }
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${goal.color}1a`, color: goal.color }}
              >
                <Icon className="size-5" />
              </div>
              <div className="flex flex-col gap-1">
                <Link href={`/goals/${goal.id}`} className="text-sm font-medium text-foreground hover:underline">
                  {goal.name}
                </Link>
                <div className="flex items-center gap-1.5">
                  {goal.isCompleted && (
                    <Badge variant="outline" className="gap-1 text-success">
                      <CheckCircle2 className="size-3" />
                      Reached
                    </Badge>
                  )}
                  {overdue && <Badge variant="secondary">Past target date</Badge>}
                  {goal.targetDate && (
                    <span className="text-xs text-muted-foreground">
                      by {format(new Date(goal.targetDate), "MMM yyyy")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8 shrink-0">
                  <MoreVertical className="size-4" />
                  <span className="sr-only">Goal actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openAllocation("DEPOSIT")}>
                  <Plus className="size-4" />
                  Add money
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openAllocation("WITHDRAW")}>
                  <Minus className="size-4" />
                  Withdraw
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault();
                    setEditOpen(true);
                  }}
                >
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={(e) => {
                    e.preventDefault();
                    setConfirmOpen(true);
                  }}
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {goal.description && (
            <p className="text-sm text-muted-foreground">{goal.description}</p>
          )}

          <Progress value={Math.min(100, pct)} />

          <div className="flex items-center justify-between text-sm">
            <span className="font-medium tabular-nums text-foreground">
              {formatCurrency(goal.savedAmount, goal.currency)}
            </span>
            <span className="text-xs text-muted-foreground">
              of {formatCurrency(goal.targetAmount, goal.currency)}
            </span>
          </div>
          {!goal.isCompleted && (
            <p className="text-xs text-muted-foreground">
              {formatCurrency(remaining, goal.currency)} to go
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <Button size="sm" variant="outline" className="flex-1" onClick={() => openAllocation("DEPOSIT")}>
              <Plus className="size-3.5" />
              Add money
            </Button>
            <Button size="sm" variant="outline" className="flex-1" asChild>
              <Link href={`/goals/${goal.id}`}>History</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <GoalFormDialog
        mode="edit"
        goal={formValues}
        defaultCurrency={goal.currency}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AllocationDialog
        goalId={goal.id}
        goalName={goal.name}
        currency={goal.currency}
        defaultDirection={allocDirection}
        open={allocOpen}
        onOpenChange={setAllocOpen}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this goal?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{goal.name}&quot; and its entire allocation history will
              be permanently deleted. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={pending}
              className="bg-destructive text-destructive-foreground hover:opacity-90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
