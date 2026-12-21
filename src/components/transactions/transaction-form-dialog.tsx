"use client";

import { useActionState, useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  createTransactionAction,
  updateTransactionAction,
  type TransactionActionState,
} from "@/server/actions/transaction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

export interface TransactionFormValues {
  id: string;
  type: "INCOME" | "EXPENSE";
  accountId: string;
  categoryId: string | null;
  amount: string;
  date: string;
  merchant: string | null;
  description: string | null;
  notes: string | null;
  tags: string[];
}

const initialState: TransactionActionState = null;
const NO_CATEGORY = "__none__";

export function TransactionFormDialog({
  mode,
  transaction,
  accounts,
  categories,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  transaction?: TransactionFormValues;
  accounts: AccountOption[];
  categories: CategoryOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form's internal state (type, account,
            category, and the action's result) starts fresh from the current
            `transaction` prop each time, instead of resetting it with a
            setState call inside an effect. */}
        <TransactionFormContent
          key={`${open ? "open" : "closed"}-${transaction?.id ?? "create"}`}
          mode={mode}
          transaction={transaction}
          accounts={accounts}
          categories={categories}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function TransactionFormContent({
  mode,
  transaction,
  accounts,
  categories,
  onOpenChange,
}: {
  mode: "create" | "edit";
  transaction?: TransactionFormValues;
  accounts: AccountOption[];
  categories: CategoryOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const action = mode === "edit" ? updateTransactionAction : createTransactionAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [type, setType] = useState<"INCOME" | "EXPENSE">(
    transaction?.type ?? "EXPENSE"
  );
  const [accountId, setAccountId] = useState(
    (transaction && accounts.some((a) => a.id === transaction.accountId) ? transaction.accountId : accounts[0]?.id) ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    (transaction?.categoryId && categories.some((c) => c.id === transaction.categoryId && c.type === (transaction.type ?? "EXPENSE")) ? transaction.categoryId : NO_CATEGORY)
  );

  useEffect(() => {
    if (state?.success) {
      toast.success(mode === "edit" ? "Transaction updated" : "Transaction added");
      onOpenChange(false);
    }
  }, [state, mode, onOpenChange]);

  const visibleCategories = categories.filter((c) => c.type === type);

  return (
    <>
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Edit transaction" : transaction?.id.startsWith("repeat-") ? "Repeat transaction" : "Add transaction"}
          </DialogTitle>
          <DialogDescription>
            {transaction?.id.startsWith("repeat-")
              ? "Review these prefilled details. This creates a separate transaction only after you save."
              : "Record money coming in or going out of an account."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          {mode === "edit" && transaction && (
            <input type="hidden" name="id" value={transaction.id} />
          )}
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="accountId" value={accountId} />
          <input
            type="hidden"
            name="categoryId"
            value={categoryId === NO_CATEGORY ? "" : categoryId}
          />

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
                <p className="text-xs text-destructive">
                  {state.fieldErrors.accountId[0]}
                </p>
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
                defaultValue={transaction?.amount}
                required
              />
              {state?.fieldErrors?.amount && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.amount[0]}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                name="date"
                type="date"
                defaultValue={transaction?.date ?? format(new Date(), "yyyy-MM-dd")}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="merchant">Merchant</Label>
            <Input
              id="merchant"
              name="merchant"
              placeholder="e.g. Whole Foods"
              defaultValue={transaction?.merchant ?? ""}
              maxLength={120}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              placeholder="Optional short note"
              defaultValue={transaction?.description ?? ""}
              maxLength={300}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tags">Tags</Label>
            <Input
              id="tags"
              name="tags"
              placeholder="comma, separated, tags"
              defaultValue={transaction?.tags.join(", ") ?? ""}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Optional"
              defaultValue={transaction?.notes ?? ""}
              maxLength={1000}
              rows={2}
            />
          </div>

          {state?.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {state.error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !accountId}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {mode === "edit" ? "Save changes" : transaction?.id.startsWith("repeat-") ? "Save new transaction" : "Add transaction"}
            </Button>
          </DialogFooter>
        </form>
    </>
  );
}
