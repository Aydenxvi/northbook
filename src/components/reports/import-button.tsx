"use client";

import { useState } from "react";
import { Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ImportDialog } from "@/components/reports/import-dialog";
import type { ImportAccountOption, ImportCategoryOption } from "@/lib/csv-transactions";

export function ImportButton({
  accounts,
  categories,
}: {
  accounts: ImportAccountOption[];
  categories: ImportCategoryOption[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={accounts.length === 0}>
        <Upload className="size-4" />
        Import CSV
      </Button>
      <ImportDialog accounts={accounts} categories={categories} open={open} onOpenChange={setOpen} />
    </>
  );
}
