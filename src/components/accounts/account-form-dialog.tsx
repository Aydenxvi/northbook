"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, Check } from "lucide-react";
import { toast } from "sonner";

import {
  createAccountAction,
  updateAccountAction,
  type AccountActionState,
} from "@/server/actions/account";
import { ACCOUNT_TYPES, CURRENCIES } from "@/lib/constants";
import { ACCOUNT_ICON_OPTIONS, ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { cn } from "@/lib/utils";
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

export interface AccountFormValues {
  id: string;
  name: string;
  type: string;
  currency: string;
  initialBalance: string;
  icon: string;
  color: string;
}

const ACCOUNT_COLORS = [
  "#10b981",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#6366f1",
];

const initialState: AccountActionState = null;

export function AccountFormDialog({
  mode,
  account,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  account?: AccountFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form's internal state (icon, color,
            type, currency, and the action's result) starts fresh from the
            current `account` prop each time, instead of resetting it with
            a setState call inside an effect. */}
        <AccountFormContent
          key={`${open ? "open" : "closed"}-${account?.id ?? "create"}`}
          mode={mode}
          account={account}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function AccountFormContent({
  mode,
  account,
  onOpenChange,
}: {
  mode: "create" | "edit";
  account?: AccountFormValues;
  onOpenChange: (open: boolean) => void;
}) {
  const action = mode === "edit" ? updateAccountAction : createAccountAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [icon, setIcon] = useState(account?.icon ?? "wallet");
  const [color, setColor] = useState(account?.color ?? ACCOUNT_COLORS[0]);
  const [type, setType] = useState(account?.type ?? ACCOUNT_TYPES[0].value);
  const [currency, setCurrency] = useState(account?.currency ?? CURRENCIES[0].code);

  useEffect(() => {
    if (state?.success) {
      toast.success(mode === "edit" ? "Account updated" : "Account created");
      onOpenChange(false);
    }
  }, [state, mode, onOpenChange]);

  return (
    <>
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Edit account" : "Add account"}
          </DialogTitle>
          <DialogDescription>
            {mode === "edit"
              ? "Update this account's details."
              : "Track a new cash, card, savings, or wallet account."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          {mode === "edit" && account && (
            <input type="hidden" name="accountId" value={account.id} />
          )}
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="currency" value={currency} />
          <input type="hidden" name="icon" value={icon} />
          <input type="hidden" name="color" value={color} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              placeholder="Main Checking"
              defaultValue={account?.name}
              required
              maxLength={80}
            />
            {state?.fieldErrors?.name && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.name[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                      {c.code} — {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state?.fieldErrors?.currency && (
                <p role="alert" className="text-xs text-destructive">{state.fieldErrors.currency[0]}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="initialBalance">
              {mode === "edit" ? "Initial balance" : "Starting balance"}
            </Label>
            <Input
              id="initialBalance"
              name="initialBalance"
              type="number"
              step="0.0001"
              placeholder="0.00"
              defaultValue={account?.initialBalance}
              required
            />
            {mode === "edit" && (
              <p className="text-xs text-muted-foreground">
                Changing this recalculates the account&apos;s current balance
                from its transaction history.
              </p>
            )}
            {state?.fieldErrors?.initialBalance && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.initialBalance[0]}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_ICON_OPTIONS.map((key) => {
                const Icon = ICON_MAP[key] ?? DEFAULT_ICON;
                const selected = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    aria-pressed={selected}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-lg border transition-colors",
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted/60"
                    )}
                  >
                    <Icon className="size-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_COLORS.map((c) => {
                const selected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-pressed={selected}
                    className="flex size-8 items-center justify-center rounded-full ring-offset-2 transition-transform hover:scale-105"
                    style={{
                      backgroundColor: c,
                      boxShadow: selected ? `0 0 0 2px ${c}` : undefined,
                      outline: selected ? "2px solid var(--background)" : undefined,
                      outlineOffset: selected ? "-4px" : undefined,
                    }}
                  >
                    {selected && <Check className="size-4 text-white" />}
                  </button>
                );
              })}
            </div>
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
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {mode === "edit" ? "Save changes" : "Add account"}
            </Button>
          </DialogFooter>
        </form>
    </>
  );
}
