"use client";

import { useTransition } from "react";
import { format } from "date-fns";
import { Trash2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { toast } from "sonner";

import { deleteAllocationAction } from "@/server/actions/goal";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface AllocationRowData {
  id: string;
  amount: string;
  date: string;
  note: string | null;
  currency: string;
}

export function AllocationHistoryRow({ allocation }: { allocation: AllocationRowData }) {
  const [pending, startTransition] = useTransition();
  const isWithdrawal = Number(allocation.amount) < 0;

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteAllocationAction(allocation.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success("Entry removed");
      }
    });
  }

  return (
    <div className="flex items-center gap-3 py-2.5">
      <div
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          isWithdrawal ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"
        )}
      >
        {isWithdrawal ? (
          <ArrowDownRight className="size-4" />
        ) : (
          <ArrowUpRight className="size-4" />
        )}
      </div>
      <div className="flex-1">
        <p className="text-sm text-foreground">
          {allocation.note || (isWithdrawal ? "Withdrawal" : "Deposit")}
        </p>
        <p className="text-xs text-muted-foreground">
          {format(new Date(allocation.date), "MMM d, yyyy")}
        </p>
      </div>
      <span
        className={cn(
          "text-sm font-semibold tabular-nums",
          isWithdrawal ? "text-destructive" : "text-success"
        )}
      >
        {formatCurrency(allocation.amount, allocation.currency, { signDisplay: "always" })}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
        disabled={pending}
        onClick={handleDelete}
      >
        <Trash2 className="size-3.5" />
        <span className="sr-only">Delete entry</span>
      </Button>
    </div>
  );
}
