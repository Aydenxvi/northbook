"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  BudgetFormDialog,
  type CategoryOption,
} from "@/components/budgets/budget-form-dialog";

export function AddBudgetButton({
  categories,
  period,
  defaultCurrency,
}: {
  categories: CategoryOption[];
  period: Date;
  defaultCurrency: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={categories.length === 0}>
        <Plus className="size-4" />
        Set a budget
      </Button>
      <BudgetFormDialog
        categories={categories}
        period={period}
        defaultCurrency={defaultCurrency}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
