"use client";

import { useActionState, useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { addAllocationAction, type GoalActionState } from "@/server/actions/goal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const initialState: GoalActionState = null;

export function AllocationDialog({
  goalId,
  goalName,
  currency,
  defaultDirection = "DEPOSIT",
  open,
  onOpenChange,
}: {
  goalId: string;
  goalName: string;
  currency: string;
  defaultDirection?: "DEPOSIT" | "WITHDRAW";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so direction/fields reset to defaults
            instead of persisting stale state from the last time it opened. */}
        <AllocationFormContent
          key={open ? "open" : "closed"}
          goalId={goalId}
          goalName={goalName}
          currency={currency}
          defaultDirection={defaultDirection}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function AllocationFormContent({
  goalId,
  goalName,
  currency,
  defaultDirection,
  onOpenChange,
}: {
  goalId: string;
  goalName: string;
  currency: string;
  defaultDirection: "DEPOSIT" | "WITHDRAW";
  onOpenChange: (open: boolean) => void;
}) {
  const [state, formAction, pending] = useActionState(addAllocationAction, initialState);
  const [direction, setDirection] = useState<"DEPOSIT" | "WITHDRAW">(defaultDirection);

  useEffect(() => {
    if (state?.success) {
      toast.success(direction === "WITHDRAW" ? "Withdrawal recorded" : "Money added");
      onOpenChange(false);
    }
  }, [state, direction, onOpenChange]);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{goalName}</DialogTitle>
        <DialogDescription>
          Record money moved toward or out of this goal.
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="goalId" value={goalId} />
        <input type="hidden" name="direction" value={direction} />

        <Tabs
          value={direction}
          onValueChange={(v) => setDirection(v as "DEPOSIT" | "WITHDRAW")}
        >
          <TabsList className="w-full">
            <TabsTrigger value="DEPOSIT">Add money</TabsTrigger>
            <TabsTrigger value="WITHDRAW">Withdraw</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amount">Amount ({currency})</Label>
            <Input
              id="amount"
              name="amount"
              type="number"
              step="0.0001"
              min="0"
              placeholder="0.00"
              required
            />
            {state?.fieldErrors?.amount && (
              <p className="text-xs text-destructive">{state.fieldErrors.amount[0]}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              name="date"
              type="date"
              defaultValue={format(new Date(), "yyyy-MM-dd")}
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="note">Note</Label>
          <Input id="note" name="note" placeholder="Optional" maxLength={300} />
        </div>

        {state?.error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {state.error}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {direction === "WITHDRAW" ? "Record withdrawal" : "Add money"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
