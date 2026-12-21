"use client";

import { useState, useTransition } from "react";
import Papa from "papaparse";
import { Upload, FileDown, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { importTransactionsAction } from "@/server/actions/csv-import";
import {
  validateImportRow,
  buildImportTemplateCsv,
  type RawImportRow,
  type ImportAccountOption,
  type ImportCategoryOption,
  type ImportRowResult,
} from "@/lib/csv-transactions";
import { formatCurrency } from "@/lib/money";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

export function ImportDialog({
  accounts,
  categories,
  open,
  onOpenChange,
}: {
  accounts: ImportAccountOption[];
  categories: ImportCategoryOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {/* Rekeyed on every open so a previous file's preview never
            lingers into a fresh upload. */}
        <ImportDialogContent
          key={open ? "open" : "closed"}
          accounts={accounts}
          categories={categories}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}

function ImportDialogContent({
  accounts,
  categories,
  onOpenChange,
}: {
  accounts: ImportAccountOption[];
  categories: ImportCategoryOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawRows, setRawRows] = useState<RawImportRow[]>([]);
  const [results, setResults] = useState<ImportRowResult[]>([]);
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<{
    imported: number;
    failed: number;
    errors: { rowIndex: number; error: string }[];
  } | null>(null);

  const validCount = results.filter((r) => r.ok).length;
  const invalidCount = results.length - validCount;

  function handleFile(file: File) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("CSV files are limited to 2 MB and 2,000 rows.");
      return;
    }
    setFileName(file.name);
    setDone(null);
    Papa.parse<RawImportRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (parsed) => {
        const rows = parsed.data;
        if (rows.length > 2000) {
          toast.error("Import up to 2,000 rows at a time.");
          setRawRows([]);
          setResults([]);
          return;
        }
        setRawRows(rows);
        setResults(rows.map((row, i) => validateImportRow(i, row, accounts, categories)));
      },
      error: (err) => {
        toast.error(`Couldn't read that file: ${err.message}`);
      },
    });
  }

  function handleDownloadTemplate() {
    const blob = new Blob([buildImportTemplateCsv()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transactions-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport() {
    startTransition(async () => {
      const summary = await importTransactionsAction(rawRows);
      setDone({ imported: summary.imported, failed: summary.failed, errors: summary.errors });
      if (summary.imported > 0) {
        toast.success(
          `Imported ${summary.imported} transaction${summary.imported === 1 ? "" : "s"}` +
            (summary.failed > 0 ? ` — ${summary.failed} skipped` : "")
        );
      } else {
        toast.error("Nothing was imported — check the errors below.");
      }
      for (const w of summary.warnings) toast.info(w);
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Import transactions</DialogTitle>
        <DialogDescription>
          Upload a CSV with columns: date, type, account, category, amount,
          merchant, description, notes, tags. Account and category names
          must match ones you already have.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <label className="cursor-pointer">
              <Upload className="size-4" />
              Choose CSV file
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </label>
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDownloadTemplate}>
            <FileDown className="size-4" />
            Download template
          </Button>
          {fileName && <span className="text-xs text-muted-foreground">{fileName}</span>}
        </div>

        {results.length > 0 && (
          <>
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-1 text-success">
                <CheckCircle2 className="size-4" />
                {validCount} ready to import
              </span>
              {invalidCount > 0 && (
                <span className="flex items-center gap-1 text-destructive">
                  <XCircle className="size-4" />
                  {invalidCount} with errors
                </span>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Row</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((r) => (
                    <TableRow key={r.ok ? r.row.rowIndex : r.row.rowIndex}>
                      <TableCell className="text-muted-foreground">
                        {(r.ok ? r.row.rowIndex : r.row.rowIndex) + 1}
                      </TableCell>
                      {r.ok ? (
                        <>
                          <TableCell>{r.row.date.toISOString().slice(0, 10)}</TableCell>
                          <TableCell>{r.row.type}</TableCell>
                          <TableCell>{r.row.accountName}</TableCell>
                          <TableCell className="tabular-nums">
                            {formatCurrency(r.row.amount, r.row.currency)}
                          </TableCell>
                          <TableCell>
                            {r.row.warning ? (
                              <span className="text-xs text-warning">{r.row.warning}</span>
                            ) : (
                              <span className="text-xs text-success">OK</span>
                            )}
                          </TableCell>
                        </>
                      ) : (
                        <TableCell colSpan={5} className="text-xs text-destructive">
                          {r.row.error}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}

        {done && (
          <div className="space-y-2" role="status">
            <p className="text-sm text-foreground">
              Imported {done.imported} transaction{done.imported === 1 ? "" : "s"}
              {done.failed > 0 ? `, skipped ${done.failed} (invalid or duplicate).` : "."}
            </p>
            {done.errors.length > 0 && (
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-destructive/20 bg-destructive/5 p-2 text-xs text-destructive">
                {done.errors.slice(0, 20).map((e, i) => (
                  <p key={i}>Row {e.rowIndex + 1}: {e.error}</p>
                ))}
                {done.errors.length > 20 && <p>…and {done.errors.length - 20} more.</p>}
              </div>
            )}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
          {done ? "Close" : "Cancel"}
        </Button>
        {!done && (
          <Button onClick={handleImport} disabled={validCount === 0 || pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Import {validCount > 0 ? validCount : ""} transaction{validCount === 1 ? "" : "s"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
