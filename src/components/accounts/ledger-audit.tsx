"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { reconcileMyBalancesAction } from "@/server/actions/reconcile";
import type { LedgerAuditRow } from "@/server/db/audit";
import { formatCurrency } from "@/lib/money";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function LedgerAudit({ rows }: { rows: LedgerAuditRow[] }) {
  const mismatched = rows.filter((r) => !r.matchesLedger);
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const repair = () => {
    startTransition(async () => {
      try {
        const result = await reconcileMyBalancesAction();
        if (result.error) toast.error(result.error);
        else toast.success(result.repaired ? `${result.repaired} account balance${result.repaired === 1 ? "" : "s"} recalculated` : "Balances already match the ledger");
        router.refresh();
      } catch {
        toast.error("Could not reconcile accounts. Please try again.");
      } finally {
        setConfirm(false);
      }
    });
  };

  return (
    <section className={`nb-audit-panel ${mismatched.length ? "has-issues" : "is-healthy"}`} aria-label="Ledger integrity">
      <div className="nb-audit-icon">
        {mismatched.length ? <AlertTriangle className="size-5" /> : <ShieldCheck className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">Ledger integrity</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {mismatched.length
            ? `${mismatched.length} account balance${mismatched.length === 1 ? " differs" : "s differ"} from the opening balance plus posted transactions.`
            : `${rows.length} account${rows.length === 1 ? "" : "s"} checked · stored balances match the transaction ledger.`}
        </p>
        {mismatched.length > 0 && (
          <div className="mt-3 space-y-2 text-xs">
            {mismatched.slice(0, 5).map((row) => (
              <p key={row.id} className="flex flex-wrap gap-2">
                <span className="font-semibold text-foreground">{row.name}:</span>
                <span className="text-muted-foreground">stored {formatCurrency(row.currentBalance, row.currency)}</span>
                <span className="text-muted-foreground">ledger {formatCurrency(row.expectedBalance, row.currency)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      {mismatched.length ? (
        <Button variant="outline" size="sm" onClick={() => setConfirm(true)} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
          Reconcile
        </Button>
      ) : (
        <span className="nb-audit-status"><CheckCircle2 className="size-4" /> Verified</span>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reconcile account balances?</AlertDialogTitle>
            <AlertDialogDescription>
              This recalculates the stored balances of {mismatched.length} affected account{mismatched.length === 1 ? "" : "s"} from the opening amounts and transaction ledger. Transactions will not be deleted or edited.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); repair(); }} disabled={pending}>Recalculate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
