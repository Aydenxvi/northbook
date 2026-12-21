"use client";

import { useMemo, useState, useTransition } from "react";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
  type SortingState,
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  MoreVertical,
  Pencil,
  CopyPlus,
  Trash2,
  ArrowLeftRight,
} from "lucide-react";
import { toast } from "sonner";

import { deleteTransactionAction } from "@/server/actions/transaction";
import { formatCurrency } from "@/lib/money";
import { getIcon } from "@/lib/icon-map";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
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
  TransactionFormDialog,
  type AccountOption,
  type CategoryOption,
} from "@/components/transactions/transaction-form-dialog";
import { TransferFormDialog } from "@/components/transactions/transfer-form-dialog";

export interface TransactionRow {
  id: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: string;
  currency: string;
  date: string;
  merchant: string | null;
  description: string | null;
  notes: string | null;
  tags: string[];
  accountId: string;
  accountName: string;
  accountIcon: string;
  accountColor: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  transferId: string | null;
  transferDirection: "IN" | "OUT" | null;
  counterpartyAccountName: string | null;
  transfer?: {
    fromAccountId: string;
    toAccountId: string;
    fromAmount: string;
    toAmount: string;
    description: string | null;
  };
}

// TanStack Table v9 requires features and column helpers to be stable
// (module-scoped) rather than re-created on every render — see
// node_modules/@tanstack/react-table/skills/getting-started/SKILL.md.
const tableFeatureSet = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic, datetime: sortFn_datetime },
});
const columnHelper = createColumnHelper<typeof tableFeatureSet, TransactionRow>();

function SortIcon({ state }: { state: false | "asc" | "desc" }) {
  if (state === "asc") return <ArrowUp className="size-3.5" />;
  if (state === "desc") return <ArrowDown className="size-3.5" />;
  return <ArrowUpDown className="size-3.5 opacity-40" />;
}

export function TransactionsTable({
  rows,
  accounts,
  categories,
}: {
  rows: TransactionRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);
  const [editingRow, setEditingRow] = useState<TransactionRow | null>(null);
  const [repeatingRow, setRepeatingRow] = useState<TransactionRow | null>(null);
  const [deletingRow, setDeletingRow] = useState<TransactionRow | null>(null);
  const [pending, startTransition] = useTransition();

  const columns = useMemo(
    () =>
      columnHelper.columns([
      columnHelper.accessor("date", {
        header: "Date",
        sortFn: "datetime",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {format(new Date(row.original.date), "MMM d, yyyy")}
          </span>
        ),
      }),
      columnHelper.display({
        id: "description",
        header: "Transaction",
        cell: ({ row }) => {
          const t = row.original;
          const CategoryIcon = t.categoryIcon ? getIcon(t.categoryIcon) : null;
          const primaryLabel =
            t.merchant || t.description || (t.type === "TRANSFER" ? "Transfer" : "Uncategorized");
          return (
            <div className="flex items-center gap-2.5">
              <div
                className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: `${t.categoryColor ?? t.accountColor}1a`,
                  color: t.categoryColor ?? t.accountColor,
                }}
              >
                {t.type === "TRANSFER" ? (
                  <ArrowLeftRight className="size-4" />
                ) : CategoryIcon ? (
                  <CategoryIcon className="size-4" />
                ) : (
                  <ArrowLeftRight className="size-4" />
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-foreground">
                  {primaryLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  {t.categoryName && (
                    <span className="text-xs text-muted-foreground">
                      {t.categoryName}
                    </span>
                  )}
                  {t.type === "TRANSFER" && t.counterpartyAccountName && (
                    <span className="text-xs text-muted-foreground">
                      {t.transferDirection === "OUT" ? "to" : "from"}{" "}
                      {t.counterpartyAccountName}
                    </span>
                  )}
                  {t.tags.length > 0 && (
                    <div className="flex gap-1">
                      {t.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="secondary" className="px-1.5 py-0">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "account",
        header: "Account",
        cell: ({ row }) => (
          <span className="text-sm text-foreground">
            {row.original.accountName}
          </span>
        ),
      }),
      columnHelper.accessor((row) => Number(row.amount), {
        id: "amount",
        header: () => <div className="text-right">Amount</div>,
        sortFn: "basic",
        cell: ({ row }) => {
          const t = row.original;
          const negative =
            t.type === "EXPENSE" ||
            (t.type === "TRANSFER" && t.transferDirection === "OUT");
          return (
            <div
              className={cn(
                "text-right text-sm font-semibold tabular-nums",
                t.type === "TRANSFER"
                  ? "text-foreground"
                  : negative
                    ? "text-destructive"
                    : "text-success"
              )}
            >
              {negative ? "−" : t.type === "INCOME" ? "+" : ""}
              {formatCurrency(t.amount, t.currency, { signDisplay: "never" })}
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreVertical className="size-4" />
                <span className="sr-only">Transaction actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditingRow(row.original)}>
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              {row.original.type !== "TRANSFER" && (
                <DropdownMenuItem onSelect={() => setRepeatingRow(row.original)}>
                  <CopyPlus className="size-4" />
                  Repeat as new
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeletingRow(row.original)}
              >
                <Trash2 className="size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      }),
      ]),
    []
  );

  const table = useTable({
    features: tableFeatureSet,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    state: { sorting },
    onSortingChange: setSorting,
  });

  function handleDelete() {
    if (!deletingRow) return;
    startTransition(async () => {
      const result = await deleteTransactionAction(deletingRow.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success(
          deletingRow.type === "TRANSFER" ? "Transfer deleted" : "Transaction deleted"
        );
      }
      setDeletingRow(null);
    });
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-16 text-center">
        <p className="font-medium text-foreground">No transactions found</p>
        <p className="text-sm text-muted-foreground">
          Try adjusting your filters, or add your first transaction.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="nb-transaction-table rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sortable = header.column.id === "date" || header.column.id === "amount";
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          onClick={() => header.column.toggleSorting()}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          <table.FlexRender header={header} />
                          <SortIcon state={header.column.getIsSorted()} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {repeatingRow && repeatingRow.type !== "TRANSFER" && (
        <TransactionFormDialog
          mode="create"
          accounts={accounts}
          categories={categories}
          transaction={{
            id: `repeat-${repeatingRow.id}`,
            type: repeatingRow.type,
            accountId: repeatingRow.accountId,
            categoryId: repeatingRow.categoryId,
            amount: repeatingRow.amount,
            date: format(new Date(), "yyyy-MM-dd"),
            merchant: repeatingRow.merchant,
            description: repeatingRow.description,
            notes: repeatingRow.notes,
            tags: repeatingRow.tags,
          }}
          open={!!repeatingRow}
          onOpenChange={(open) => !open && setRepeatingRow(null)}
        />
      )}
      {editingRow && editingRow.type !== "TRANSFER" && (
        <TransactionFormDialog
          mode="edit"
          accounts={accounts}
          categories={categories}
          transaction={{
            id: editingRow.id,
            type: editingRow.type as "INCOME" | "EXPENSE",
            accountId: editingRow.accountId,
            categoryId: editingRow.categoryId,
            amount: editingRow.amount,
            date: editingRow.date.slice(0, 10),
            merchant: editingRow.merchant,
            description: editingRow.description,
            notes: editingRow.notes,
            tags: editingRow.tags,
          }}
          open={!!editingRow}
          onOpenChange={(open) => !open && setEditingRow(null)}
        />
      )}

      {editingRow && editingRow.type === "TRANSFER" && editingRow.transfer && editingRow.transferId && (
        <TransferFormDialog
          mode="edit"
          accounts={accounts}
          transfer={{
            id: editingRow.transferId,
            fromAccountId: editingRow.transfer.fromAccountId,
            toAccountId: editingRow.transfer.toAccountId,
            fromAmount: editingRow.transfer.fromAmount,
            toAmount: editingRow.transfer.toAmount,
            date: editingRow.date.slice(0, 10),
            description: editingRow.transfer.description,
          }}
          open={!!editingRow}
          onOpenChange={(open) => !open && setEditingRow(null)}
        />
      )}

      <AlertDialog
        open={!!deletingRow}
        onOpenChange={(open) => !open && setDeletingRow(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deletingRow?.type === "TRANSFER" ? "Delete transfer?" : "Delete transaction?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deletingRow?.type === "TRANSFER"
                ? "Both sides of this transfer will be removed and both accounts' balances recalculated."
                : "This transaction will be permanently removed and the account balance recalculated."}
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
    </>
  );
}
