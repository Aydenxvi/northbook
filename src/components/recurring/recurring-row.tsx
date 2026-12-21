"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  deleteRecurringAction,
  pauseRecurringAction,
  resumeRecurringAction,
} from "@/server/actions/recurring";
import { RECURRING_FREQUENCIES } from "@/lib/constants";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
  RecurringFormDialog,
  type AccountOption,
  type CategoryOption,
  type RecurringFormValues,
} from "@/components/recurring/recurring-form-dialog";

export interface RecurringRowData {
  id: string;
  accountId: string;
  accountName: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  type: "INCOME" | "EXPENSE";
  amount: string;
  currency: string;
  merchant: string | null;
  description: string | null;
  frequency: string;
  startDate: string;
  endDate: string | null;
  nextOccurrence: string;
  isActive: boolean;
  accountArchived: boolean;
}

export function RecurringRow({
  rule,
  accounts,
  categories,
}: {
  rule: RecurringRowData;
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const Icon = rule.categoryIcon ? ICON_MAP[rule.categoryIcon] ?? DEFAULT_ICON : DEFAULT_ICON;
  const frequencyLabel =
    RECURRING_FREQUENCIES.find((f) => f.value === rule.frequency)?.label ?? rule.frequency;
  const isDue = !rule.accountArchived && new Date(rule.nextOccurrence) <= new Date();

  const formValues: RecurringFormValues = {
    id: rule.id,
    accountId: rule.accountId,
    categoryId: rule.categoryId,
    type: rule.type,
    amount: rule.amount,
    merchant: rule.merchant,
    description: rule.description,
    frequency: rule.frequency,
    startDate: rule.startDate,
    endDate: rule.endDate,
  };

  function handleToggleActive(checked: boolean) {
    startTransition(async () => {
      const result = checked
        ? await resumeRecurringAction(rule.id)
        : await pauseRecurringAction(rule.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success(checked ? "Resumed" : "Paused");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteRecurringAction(rule.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success("Recurring rule deleted");
      }
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        <div
          className="flex size-9 shrink-0 items-center justify-center rounded-lg"
          style={{
            backgroundColor: `${rule.categoryColor ?? "#6b7280"}1a`,
            color: rule.categoryColor ?? "#6b7280",
          }}
        >
          <Icon className="size-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium text-foreground">
              {rule.merchant || rule.description || rule.categoryName || "Recurring"}
            </span>
            <Badge variant="outline">{frequencyLabel}</Badge>
            {!rule.isActive && <Badge variant="secondary">Paused</Badge>}
            {rule.accountArchived && <Badge variant="outline">Account archived</Badge>}
            {rule.isActive && isDue && <Badge>Due</Badge>}
          </div>
          <p className="text-xs text-muted-foreground">
            {rule.accountName} &middot; next {format(new Date(rule.nextOccurrence), "MMM d, yyyy")}
          </p>
        </div>

        <span
          className={cn(
            "shrink-0 text-sm font-semibold tabular-nums",
            rule.type === "EXPENSE" ? "text-destructive" : "text-success"
          )}
        >
          {rule.type === "EXPENSE" ? "-" : "+"}
          {formatCurrency(rule.amount, rule.currency, { signDisplay: "never" })}
        </span>

        <Switch
          checked={rule.isActive}
          onCheckedChange={handleToggleActive}
          disabled={pending || rule.accountArchived}
          aria-label={rule.isActive ? "Pause rule" : "Resume rule"}
        />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8 shrink-0">
              <MoreVertical className="size-4" />
              <span className="sr-only">Rule actions</span>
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
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <RecurringFormDialog
        mode="edit"
        rule={formValues}
        accounts={accounts}
        categories={categories}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this recurring rule?</AlertDialogTitle>
            <AlertDialogDescription>
              Transactions it already generated are kept. Only the rule
              itself — and any future occurrences — will be removed.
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
