"use client";

import { useState, useTransition } from "react";
import { MoreVertical, Pencil, Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";

import {
  archiveAccountAction,
  unarchiveAccountAction,
} from "@/server/actions/account";
import { ACCOUNT_TYPES } from "@/lib/constants";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { formatCurrency, isNegative } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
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
import {
  AccountFormDialog,
  type AccountFormValues,
} from "@/components/accounts/account-form-dialog";

export interface AccountCardData {
  id: string;
  name: string;
  type: string;
  currency: string;
  currentBalance: string;
  initialBalance: string;
  icon: string;
  color: string;
  isArchived: boolean;
}

export function AccountCard({ account }: { account: AccountCardData }) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  // Direct map lookup (not a getIcon(...) call) so this stays a plain
  // member access rather than a call expression — the latter trips
  // react-hooks/static-components ("component created during render"),
  // since the linter can't prove a function call always returns the same
  // stable component reference.
  const Icon = ICON_MAP[account.icon] ?? DEFAULT_ICON;
  const typeLabel =
    ACCOUNT_TYPES.find((t) => t.value === account.type)?.label ??
    account.type;
  const negative = isNegative(account.currentBalance);

  const formValues: AccountFormValues = {
    id: account.id,
    name: account.name,
    type: account.type,
    currency: account.currency,
    initialBalance: account.initialBalance,
    icon: account.icon,
    color: account.color,
  };

  function handleToggleArchive() {
    startTransition(async () => {
      const result = account.isArchived
        ? await unarchiveAccountAction(account.id)
        : await archiveAccountAction(account.id);

      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success(account.isArchived ? "Account restored" : "Account archived");
      }
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <Card className={cn("nb-account-card", account.isArchived && "opacity-60")}>
        <CardContent className="relative flex items-start justify-between gap-3 p-6"><div className="nb-account-card-accent" style={{backgroundColor: account.color}} aria-hidden="true" />
          <div className="flex items-start gap-3">
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${account.color}1a`, color: account.color }}
            >
              <Icon className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                {account.name}
              </p>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline">{typeLabel}</Badge>
                <Badge variant="outline">{account.currency}</Badge>
                {account.isArchived && (
                  <Badge variant="secondary">Archived</Badge>
                )}
              </div>
              <p
                className={cn(
                  "mt-3 text-[clamp(1.25rem,2vw,1.7rem)] font-semibold tracking-tight tabular-nums",
                  negative ? "text-destructive" : "text-foreground"
                )}
              >
                {formatCurrency(account.currentBalance, account.currency)}
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 shrink-0">
                <MoreVertical className="size-4" />
                <span className="sr-only">Account actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setEditOpen(true);
                }}
              >
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                variant={account.isArchived ? "default" : "destructive"}
                onSelect={(e) => {
                  e.preventDefault();
                  setConfirmOpen(true);
                }}
              >
                {account.isArchived ? (
                  <ArchiveRestore className="size-4" />
                ) : (
                  <Archive className="size-4" />
                )}
                {account.isArchived ? "Unarchive" : "Archive"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardContent>
      </Card>

      <AccountFormDialog
        mode="edit"
        account={formValues}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {account.isArchived ? "Unarchive account?" : "Archive account?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {account.isArchived
                ? `"${account.name}" will reappear in your active accounts and dashboard totals.`
                : `"${account.name}" will be hidden from your active accounts and dashboard totals. Its transaction history is kept. Active recurring rules linked to it will be paused and must be resumed manually after unarchiving.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleToggleArchive();
              }}
              disabled={pending}
              className={
                account.isArchived
                  ? undefined
                  : "bg-destructive text-destructive-foreground hover:opacity-90"
              }
            >
              {account.isArchived ? "Unarchive" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
