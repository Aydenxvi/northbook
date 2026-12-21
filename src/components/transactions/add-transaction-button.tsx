"use client";

import { useEffect, useState } from "react";
import { Plus, ArrowLeftRight, Receipt } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  TransactionFormDialog,
  type AccountOption,
  type CategoryOption,
} from "@/components/transactions/transaction-form-dialog";
import { TransferFormDialog } from "@/components/transactions/transfer-form-dialog";

export function AddTransactionButton({
  accounts,
  categories,
  compact = false,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
  compact?: boolean;
}) {
  const [transactionOpen, setTransactionOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  const disabled = accounts.length === 0;
  const canTransfer = accounts.length >= 2;

  useEffect(() => {
    if (!compact || disabled) return;
    function onShortcut(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]")) return;
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "q") {
        event.preventDefault();
        setTransactionOpen(true);
      }
    }
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, [compact, disabled]);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button disabled={disabled} size={compact ? "sm" : "default"} title={compact ? "Quick add transaction (Alt+Q)" : undefined}>
            <Plus className="size-4" />
            {compact ? "Quick add" : "Add"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setTransactionOpen(true)}>
            <Receipt className="size-4" />
            Income / expense
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!canTransfer}
            onSelect={() => setTransferOpen(true)}
          >
            <ArrowLeftRight className="size-4" />
            Transfer
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {!disabled && (
        <TransactionFormDialog
          mode="create"
          accounts={accounts}
          categories={categories}
          open={transactionOpen}
          onOpenChange={setTransactionOpen}
        />
      )}
      {canTransfer && (
        <TransferFormDialog
          mode="create"
          accounts={accounts}
          open={transferOpen}
          onOpenChange={setTransferOpen}
        />
      )}
    </>
  );
}
