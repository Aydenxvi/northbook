"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { runDueRecurringAction } from "@/server/actions/recurring";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function RunDueButton({ dueCount }: { dueCount: number }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleRun() {
    startTransition(async () => {
      try {
        const result = await runDueRecurringAction();
        if (result.generated === 0) {
          toast.info("Nothing due right now");
        } else {
          toast.success(`Posted ${result.generated} transaction${result.generated === 1 ? "" : "s"}`);
        }
        router.refresh();
      } catch {
        toast.error("Could not post recurring transactions. Try again.");
      } finally {
        setConfirm(false);
      }
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setConfirm(true)} disabled={pending || dueCount === 0}>
        <RefreshCw className={pending ? "size-4 animate-spin" : "size-4"} />
        Run due now
        {dueCount > 0 && (
          <span className="ml-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">{dueCount}</span>
        )}
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Post scheduled transactions?</AlertDialogTitle>
            <AlertDialogDescription>
              {dueCount} schedule{dueCount === 1 ? " has" : "s have"} due entries. Confirming will add any outstanding occurrences
              to your ledger and update account balances. Long-overdue schedules may post multiple transactions (up to 36 per rule per run).
              The operation is idempotent, but it does change your financial records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={(event) => { event.preventDefault(); handleRun(); }}>
              {pending ? "Posting…" : "Confirm and post"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
