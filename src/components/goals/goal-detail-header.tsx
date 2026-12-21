"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Minus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { deleteGoalAction } from "@/server/actions/goal";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { GoalFormDialog, type GoalFormValues } from "@/components/goals/goal-form-dialog";
import { AllocationDialog } from "@/components/goals/allocation-dialog";

export function GoalDetailHeader({ goal }: { goal: GoalFormValues }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocDirection, setAllocDirection] = useState<"DEPOSIT" | "WITHDRAW">("DEPOSIT");
  const [pending, startTransition] = useTransition();

  function openAllocation(direction: "DEPOSIT" | "WITHDRAW") {
    setAllocDirection(direction);
    setAllocOpen(true);
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteGoalAction(goal.id);
      if (result?.error) {
        toast.error(result.error);
        setConfirmOpen(false);
        return;
      }
      toast.success("Goal deleted");
      router.push("/goals");
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" onClick={() => openAllocation("DEPOSIT")}>
        <Plus className="size-4" />
        Add money
      </Button>
      <Button size="sm" variant="outline" onClick={() => openAllocation("WITHDRAW")}>
        <Minus className="size-4" />
        Withdraw
      </Button>
      <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
        <Pencil className="size-4" />
        Edit
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 className="size-4" />
      </Button>

      <GoalFormDialog
        mode="edit"
        goal={goal}
        defaultCurrency={goal.currency}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <AllocationDialog
        goalId={goal.id}
        goalName={goal.name}
        currency={goal.currency}
        defaultDirection={allocDirection}
        open={allocOpen}
        onOpenChange={setAllocOpen}
      />
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this goal?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{goal.name}&quot; and its entire allocation history will
              be permanently deleted. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={pending}
              className="bg-destructive text-destructive-foreground hover:opacity-90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
