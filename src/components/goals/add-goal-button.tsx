"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GoalFormDialog } from "@/components/goals/goal-form-dialog";

export function AddGoalButton({ defaultCurrency }: { defaultCurrency: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        New goal
      </Button>
      <GoalFormDialog
        mode="create"
        defaultCurrency={defaultCurrency}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
