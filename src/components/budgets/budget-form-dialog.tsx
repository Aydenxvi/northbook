"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { upsertBudgetAction, type BudgetActionState } from "@/server/actions/budget";
import { CURRENCIES } from "@/lib/constants";
import { toMonthInputValue } from "@/lib/validation/budget";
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
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export interface CategoryOption {
  id: string;
  name: string;
}

export interface BudgetFormValues {
  id: string;
  categoryId: string;
  amount: string;
  currency: string;
}

const initialState: BudgetActionState = null;

export function BudgetFormDialog({
  budget,
  categories,
  period,
  defaultCurrency,
  open,
  onOpenChange,
}: {
  budget?: BudgetFormValues;
  categories: CategoryOption[];
  period: Date;
  defaultCurrency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form starts fresh from the current
            `budget` prop each time instead of resetting state in an effect. */}
        <BudgetFormContent
          key={`${open ? "open" : "closed"}-${budget?.id ?? "create"}`}
          budget={budget}
          categories={categories}
          period={period}
          defaultCurrency={defaultCurrency}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function BudgetFormContent({
  budget,
  categories,
  period,
  defaultCurrency,
  onOpenChange,
}: {
  budget?: BudgetFormValues;
  categories: CategoryOption[];
  period: Date;
  defaultCurrency: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, formAction, pending] = useActionState(upsertBudgetAction, initialState);
  const [categoryId, setCategoryId] = useState(budget?.categoryId ?? categories[0]?.id ?? "");
  const [currency, setCurrency] = useState(budget?.currency ?? defaultCurrency);

  useEffect(() => {
    if (state?.success) {
      toast.success(budget ? "Budget updated" : "Budget set");
      onOpenChange(false);
    }
  }, [state, budget, onOpenChange]);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{budget ? "Edit budget" : "Set a budget"}</DialogTitle>
        <DialogDescription>
          How much you plan to spend in this category for the month.
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="categoryId" value={categoryId} />
        <input type="hidden" name="currency" value={currency} />
        <input type="hidden" name="period" value={toMonthInputValue(period)} />

        <div className="flex flex-col gap-1.5">
          <Label>Category</Label>
          <Select
            value={categoryId}
            onValueChange={setCategoryId}
            disabled={!!budget}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {state?.fieldErrors?.categoryId && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.categoryId[0]}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amount">Monthly amount</Label>
            <Input
              id="amount"
              name="amount"
              type="number"
              step="0.0001"
              min="0"
              placeholder="0.00"
              defaultValue={budget?.amount}
              required
            />
            {state?.fieldErrors?.amount && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.amount[0]}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
          <Button type="submit" disabled={pending || !categoryId}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {budget ? "Save changes" : "Set budget"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
