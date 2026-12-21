"use client";

import { useState } from "react";
import { CalendarRange, Download, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

/** Custom CSV export: GET request runs on the server and still checks ownership. */
export function ExportRange({
  currency,
  accounts,
}: {
  currency: string;
  accounts: { id: string; name: string; currency: string }[];
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [accountId, setAccountId] = useState("");
  const invalid = !!(from && to && from > to);

  return (
    <Card className="nb-export-panel overflow-hidden">
      <CardContent className="flex flex-col gap-4 pt-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarRange className="size-5" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">Custom CSV export</h2>
            <p className="text-sm text-muted-foreground">Pick dates and an account. Export only what you need, with the selected currency.</p>
          </div>
        </div>
        <form method="get" action="/api/export/transactions" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.3fr_auto] xl:items-end">
          <input type="hidden" name="currency" value={currency} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-from">From</Label>
            <Input id="export-from" name="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-to">Through</Label>
            <Input id="export-to" name="to" type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-account">Account</Label>
            <select id="export-account" name="accountId" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary">
              <option value="">All {currency} accounts</option>
              {accounts.filter((a) => a.currency === currency).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <Button type="submit" disabled={invalid}><Download className="size-4" /> Export CSV</Button>
        </form>
        {invalid ? <p role="alert" className="text-xs text-destructive">End date cannot be before start date.</p> : (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" /> Transfers are omitted from re-importable CSV exports; use the full-ledger export below for an archive.</p>
        )}
        <div>
          <a href="/api/export/transactions?includeTransfers=1" className="text-xs text-primary underline-offset-4 hover:underline">Download full transaction ledger (includes transfer legs; not re-importable)</a>
        </div>
      </CardContent>
    </Card>
  );
}
