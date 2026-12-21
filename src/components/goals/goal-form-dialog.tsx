"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, Check } from "lucide-react";
import { toast } from "sonner";

import { createGoalAction, updateGoalAction, type GoalActionState } from "@/server/actions/goal";
import { CURRENCIES } from "@/lib/constants";
import { GOAL_ICON_OPTIONS, ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { cn } from "@/lib/utils";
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

export interface GoalFormValues {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currency: string;
  targetDate: string | null;
  icon: string;
  color: string;
}

const GOAL_COLORS = [
  "#10b981",
  "#0ea5e9",
  "#8b5cf6",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#6366f1",
  "#14b8a6",
];

const initialState: GoalActionState = null;

export function GoalFormDialog({
  mode,
  goal,
  defaultCurrency,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  goal?: GoalFormValues;
  defaultCurrency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rekeyed on every open so the form's internal state starts fresh
            from the current `goal` prop, instead of resetting it with a
            setState call inside an effect. */}
        <GoalFormContent
          key={`${open ? "open" : "closed"}-${goal?.id ?? "create"}`}
          mode={mode}
          goal={goal}
          defaultCurrency={defaultCurrency}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function GoalFormContent({
  mode,
  goal,
  defaultCurrency,
  onOpenChange,
}: {
  mode: "create" | "edit";
  goal?: GoalFormValues;
  defaultCurrency: string;
  onOpenChange: (open: boolean) => void;
}) {
  const action = mode === "edit" ? updateGoalAction : createGoalAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [icon, setIcon] = useState(goal?.icon ?? "piggy-bank");
  const [color, setColor] = useState(goal?.color ?? GOAL_COLORS[0]);
  const [currency, setCurrency] = useState(goal?.currency ?? defaultCurrency);

  useEffect(() => {
    if (state?.success) {
      toast.success(mode === "edit" ? "Goal updated" : "Goal created");
      onOpenChange(false);
    }
  }, [state, mode, onOpenChange]);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{mode === "edit" ? "Edit goal" : "New savings goal"}</DialogTitle>
        <DialogDescription>
          {mode === "edit"
            ? "Update this goal's details."
            : "Set something to save toward, with an optional target date."}
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="flex flex-col gap-4">
        {mode === "edit" && goal && <input type="hidden" name="id" value={goal.id} />}
        <input type="hidden" name="icon" value={icon} />
        <input type="hidden" name="color" value={color} />
        <input type="hidden" name="currency" value={currency} />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            placeholder="Emergency Fund"
            defaultValue={goal?.name}
            required
            maxLength={80}
          />
          {state?.fieldErrors?.name && (
            <p className="text-xs text-destructive">{state.fieldErrors.name[0]}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            placeholder="Optional"
            defaultValue={goal?.description ?? ""}
            maxLength={300}
            rows={2}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="targetAmount">Target amount</Label>
            <Input
              id="targetAmount"
              name="targetAmount"
              type="number"
              step="0.0001"
              min="0"
              placeholder="0.00"
              defaultValue={goal?.targetAmount}
              required
            />
            {state?.fieldErrors?.targetAmount && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.targetAmount[0]}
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
            {state?.fieldErrors?.currency && (
              <p role="alert" className="text-xs text-destructive">{state.fieldErrors.currency[0]}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="targetDate">Target date</Label>
          <Input
            id="targetDate"
            name="targetDate"
            type="date"
            defaultValue={goal?.targetDate ?? ""}
          />
          <p className="text-xs text-muted-foreground">Optional.</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Icon</Label>
          <div className="flex flex-wrap gap-2">
            {GOAL_ICON_OPTIONS.map((key) => {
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
            {GOAL_COLORS.map((c) => {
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
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {mode === "edit" ? "Save changes" : "Create goal"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
