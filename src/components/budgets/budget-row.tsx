"use client";

import { useState, useTransition } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { deleteBudgetAction } from "@/server/actions/budget";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { formatCurrency, subtractMoney, toDecimal } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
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
import {
  BudgetFormDialog,
  type CategoryOption,
} from "@/components/budgets/budget-form-dialog";

export interface BudgetRowData {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  amount: string;
  currency: string;
  spent: string;
}

export function BudgetRow({
  budget,
  categories,
  period,
}: {
  budget: BudgetRowData;
  categories: CategoryOption[];
  period: Date;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const Icon = ICON_MAP[budget.categoryIcon] ?? DEFAULT_ICON;
  const budgeted = toDecimal(budget.amount);
  const pct = budgeted.isZero() ? 0 : toDecimal(budget.spent).div(budgeted).times(100).toNumber();
  const remaining = subtractMoney(budget.amount, budget.spent);
  const over = remaining.isNegative();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteBudgetAction(budget.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success("Budget removed");
      }
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: `${budget.categoryColor}1a`,
                color: budget.categoryColor,
              }}
            >
              <Icon className="size-4" />
            </div>
            <span className="text-sm font-medium text-foreground">
              {budget.categoryName}
            </span>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-7 shrink-0">
                <MoreVertical className="size-4" />
                <span className="sr-only">Budget actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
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
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Progress
          value={Math.min(100, pct)}
          indicatorClassName={over ? "bg-destructive" : undefined}
        />

        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {formatCurrency(budget.spent, budget.currency)} of{" "}
            {formatCurrency(budget.amount, budget.currency)}
          </span>
          <span className={cn("font-medium tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>
            {over
              ? `${formatCurrency(remaining.abs(), budget.currency)} over`
              : `${formatCurrency(remaining, budget.currency)} left`}
          </span>
        </div>
      </div>

      <BudgetFormDialog
        budget={{
          id: budget.id,
          categoryId: budget.categoryId,
          amount: budget.amount,
          currency: budget.currency,
        }}
        categories={categories}
        period={period}
        defaultCurrency={budget.currency}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this budget?</AlertDialogTitle>
            <AlertDialogDescription>
              The budget for &quot;{budget.categoryName}&quot; this month will
              be removed. Your transactions are not affected.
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
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
