"use client";

import { useActionState, useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  createRecurringAction,
  updateRecurringAction,
  type RecurringActionState,
} from "@/server/actions/recurring";
import { RECURRING_FREQUENCIES } from "@/lib/constants";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface AccountOption {
  id: string;
  name: string;
  currency: string;
}

export interface CategoryOption {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
}

export interface RecurringFormValues {
  id: string;
  accountId: string;
  categoryId: string | null;
  type: "INCOME" | "EXPENSE";
  amount: string;
  merchant: string | null;
  description: string | null;
  frequency: string;
  startDate: string;
  endDate: string | null;
}

const NO_CATEGORY = "__none__";
const initialState: RecurringActionState = null;

export function RecurringFormDialog({
  mode,
  rule,
  accounts,
  categories,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  rule?: RecurringFormValues;
  accounts: AccountOption[];
  categories: CategoryOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form starts fresh from the current
            `rule` prop, instead of resetting state in an effect. */}
        <RecurringFormContent
          key={`${open ? "open" : "closed"}-${rule?.id ?? "create"}`}
          mode={mode}
          rule={rule}
          accounts={accounts}
          categories={categories}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function RecurringFormContent({
  mode,
  rule,
  accounts,
  categories,
  onOpenChange,
}: {
  mode: "create" | "edit";
  rule?: RecurringFormValues;
  accounts: AccountOption[];
  categories: CategoryOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const action = mode === "edit" ? updateRecurringAction : createRecurringAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [type, setType] = useState<"INCOME" | "EXPENSE">(rule?.type ?? "EXPENSE");
  const [accountId, setAccountId] = useState(rule?.accountId ?? accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? NO_CATEGORY);
  const [frequency, setFrequency] = useState(rule?.frequency ?? "MONTHLY");

  useEffect(() => {
    if (state?.success) {
      toast.success(mode === "edit" ? "Recurring rule updated" : "Recurring rule created");
      onOpenChange(false);
    }
  }, [state, mode, onOpenChange]);

  const visibleCategories = categories.filter((c) => c.type === type);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {mode === "edit" ? "Edit recurring rule" : "New recurring rule"}
        </DialogTitle>
        <DialogDescription>
          Automatically post this income or expense on a schedule, once you
          run it (see &quot;Run due now&quot; on the Recurring page).
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="flex flex-col gap-4">
        {mode === "edit" && rule && <input type="hidden" name="id" value={rule.id} />}
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="accountId" value={accountId} />
        <input
          type="hidden"
          name="categoryId"
          value={categoryId === NO_CATEGORY ? "" : categoryId}
        />
        <input type="hidden" name="frequency" value={frequency} />

        <Tabs value={type} onValueChange={(v) => { setType(v as "INCOME" | "EXPENSE"); setCategoryId(NO_CATEGORY); }}>
          <TabsList className="w-full">
            <TabsTrigger value="EXPENSE">Expense</TabsTrigger>
            <TabsTrigger value="INCOME">Income</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label>Account</Label>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.accountId && (
              <p className="text-xs text-destructive">{state.fieldErrors.accountId[0]}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CATEGORY}>No category</SelectItem>
                {visibleCategories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amount">Amount</Label>
            <Input
              id="amount"
              name="amount"
              type="number"
              step="0.0001"
              min="0"
              placeholder="0.00"
              defaultValue={rule?.amount}
              required
            />
            {state?.fieldErrors?.amount && (
              <p className="text-xs text-destructive">{state.fieldErrors.amount[0]}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Frequency</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECURRING_FREQUENCIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="merchant">Merchant</Label>
          <Input
            id="merchant"
            name="merchant"
            placeholder="e.g. Netflix"
            defaultValue={rule?.merchant ?? ""}
            maxLength={120}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description">Description</Label>
          <Input
            id="description"
            name="description"
            placeholder="Optional"
            defaultValue={rule?.description ?? ""}
            maxLength={300}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="startDate">Start date</Label>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              defaultValue={rule?.startDate?.slice(0, 10) ?? format(new Date(), "yyyy-MM-dd")}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="endDate">End date</Label>
            <Input
              id="endDate"
              name="endDate"
              type="date"
              defaultValue={rule?.endDate?.slice(0, 10) ?? ""}
            />
            <p className="text-xs text-muted-foreground">Optional.</p>
            {state?.fieldErrors?.endDate && (
              <p className="text-xs text-destructive">{state.fieldErrors.endDate[0]}</p>
            )}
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
          <Button type="submit" disabled={pending || !accountId}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {mode === "edit" ? "Save changes" : "Create rule"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
