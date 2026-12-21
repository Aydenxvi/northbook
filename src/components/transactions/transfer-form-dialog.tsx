"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  createTransferAction,
  updateTransferAction,
  type TransactionActionState,
} from "@/server/actions/transaction";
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
import type { AccountOption } from "@/components/transactions/transaction-form-dialog";

export interface TransferFormValues {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  fromAmount: string;
  toAmount: string;
  date: string;
  description: string | null;
}

const initialState: TransactionActionState = null;

export function TransferFormDialog({
  mode,
  transfer,
  accounts,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  transfer?: TransferFormValues;
  accounts: AccountOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form's internal state (from/to
            account, and the action's result) starts fresh from the current
            `transfer` prop each time, instead of resetting it with a
            setState call inside an effect. */}
        <TransferFormContent
          key={`${open ? "open" : "closed"}-${transfer?.id ?? "create"}`}
          mode={mode}
          transfer={transfer}
          accounts={accounts}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function TransferFormContent({
  mode,
  transfer,
  accounts,
  onOpenChange,
}: {
  mode: "create" | "edit";
  transfer?: TransferFormValues;
  accounts: AccountOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const action = mode === "edit" ? updateTransferAction : createTransferAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [fromAccountId, setFromAccountId] = useState(
    transfer?.fromAccountId ?? accounts[0]?.id ?? ""
  );
  const [toAccountId, setToAccountId] = useState(
    transfer?.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? ""
  );

  useEffect(() => {
    if (state?.success) {
      toast.success(mode === "edit" ? "Transfer updated" : "Transfer recorded");
      onOpenChange(false);
    }
  }, [state, mode, onOpenChange]);

  const fromAccount = accounts.find((a) => a.id === fromAccountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const needsExchangeRate = useMemo(
    () => !!fromAccount && !!toAccount && fromAccount.currency !== toAccount.currency,
    [fromAccount, toAccount]
  );

  return (
    <>
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Edit transfer" : "Transfer between accounts"}
          </DialogTitle>
          <DialogDescription>
            Moves money between two of your accounts without counting as
            income or an expense.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          {mode === "edit" && transfer && (
            <input type="hidden" name="id" value={transfer.id} />
          )}
          <input type="hidden" name="fromAccountId" value={fromAccountId} />
          <input type="hidden" name="toAccountId" value={toAccountId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>From account</Label>
              <Select value={fromAccountId} onValueChange={setFromAccountId}>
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
              {state?.fieldErrors?.fromAccountId && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.fromAccountId[0]}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>To account</Label>
              <Select value={toAccountId} onValueChange={setToAccountId}>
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
              {state?.fieldErrors?.toAccountId && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.toAccountId[0]}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fromAmount">
                Amount sent{fromAccount ? ` (${fromAccount.currency})` : ""}
              </Label>
              <Input
                id="fromAmount"
                name="fromAmount"
                type="number"
                step="0.0001"
                min="0"
                placeholder="0.00"
                defaultValue={transfer?.fromAmount}
                required
              />
              {state?.fieldErrors?.fromAmount && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.fromAmount[0]}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                name="date"
                type="date"
                defaultValue={transfer?.date ?? format(new Date(), "yyyy-MM-dd")}
                required
              />
            </div>
          </div>

          {needsExchangeRate && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="toAmount">
                Amount received ({toAccount?.currency})
              </Label>
              <Input
                id="toAmount"
                name="toAmount"
                type="number"
                step="0.0001"
                min="0"
                placeholder="0.00"
                defaultValue={transfer?.toAmount}
                required
              />
              <p className="text-xs text-muted-foreground">
                These accounts use different currencies — enter the exact
                amount that arrived in {toAccount?.currency}.
              </p>
              {state?.fieldErrors?.toAmount && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.toAmount[0]}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              placeholder="Optional"
              defaultValue={transfer?.description ?? ""}
              maxLength={300}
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
            <Button
              type="submit"
              disabled={pending || !fromAccountId || !toAccountId || fromAccountId === toAccountId}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              {mode === "edit" ? "Save changes" : "Record transfer"}
            </Button>
          </DialogFooter>
        </form>
    </>
  );
}
