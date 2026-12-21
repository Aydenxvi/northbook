"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  RecurringFormDialog,
  type AccountOption,
  type CategoryOption,
} from "@/components/recurring/recurring-form-dialog";

export function AddRecurringButton({
  accounts,
  categories,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={accounts.length === 0}>
        <Plus className="size-4" />
        New rule
      </Button>
      <RecurringFormDialog
        mode="create"
        accounts={accounts}
        categories={categories}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
