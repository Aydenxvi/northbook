import { Wallet, CreditCard, ShieldCheck, CalendarClock, RotateCcw } from "lucide-react";
import Link from "next/link";
import { sql } from "kysely";
import { format } from "date-fns";
import { PageHeading } from "@/components/layout/page-heading";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { addMoney, formatCurrency } from "@/lib/money";
import { parseCalendarDate, dayAfter } from "@/lib/finance-guards";
import { AccountCard } from "@/components/accounts/account-card";
import { AddAccountButton } from "@/components/accounts/add-account-button";
import { Button } from "@/components/ui/button";
import { getLedgerAudit } from "@/server/db/audit";
import { LedgerAudit } from "@/components/accounts/ledger-audit";

export const metadata = { title: "Accounts — Northbook" };

export default async function AccountsPage({ searchParams }: {
  searchParams: Promise<{ asOf?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const asOf = typeof params.asOf === "string" && parseCalendarDate(params.asOf) ? params.asOf : null;

  const accounts = await db
    .selectFrom("finance_accounts")
    .selectAll()
    .where("userId", "=", user.id)
    .orderBy("isArchived", "asc")
    .orderBy("createdAt", "asc")
    .execute();

  const ledgerAudit = await getLedgerAudit(user.id);

  const active = accounts.filter((a) => !a.isArchived);
  const archived = accounts.filter((a) => a.isArchived);

  let historicalAccounts: { id: string; name: string; currency: string; amount: string; opened: boolean }[] = [];
  if (asOf) {
    const exclusiveEnd = dayAfter(asOf)!;
    const signedAmount = sql<string>`CASE
      WHEN "type" = 'INCOME' THEN "amount"
      WHEN "type" = 'EXPENSE' THEN -"amount"
      WHEN "type" = 'TRANSFER' AND "transferDirection" = 'OUT' THEN -"amount"
      WHEN "type" = 'TRANSFER' AND "transferDirection" = 'IN' THEN "amount"
      ELSE 0 END`;
    const amounts = await db.selectFrom("transactions")
      .select(["accountId", sql<string>`COALESCE(SUM(${signedAmount}), 0)`.as("netChange")])
      .where("userId", "=", user.id)
      .where("date", "<", exclusiveEnd)
      .groupBy("accountId")
      .execute();
    const totals = new Map(amounts.map((a) => [a.accountId, a.netChange]));
    historicalAccounts = accounts.map((account) => ({
      id: account.id,
      name: account.name,
      currency: account.currency,
      amount: addMoney(account.initialBalance, totals.get(account.id) ?? "0").toFixed(4),
      opened: new Date(account.createdAt) < exclusiveEnd,
    }));
  }

  const totalsByCurrency = active.reduce<Record<string, string>>((acc, a) => {
    acc[a.currency] = addMoney(acc[a.currency] ?? 0, a.currentBalance).toFixed(4);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="YOUR MONEY / 02" title="Accounts & wallets"
        description="Every account, every balance. All in one calm place."
        icon={Wallet} action={<AddAccountButton />} />

      <LedgerAudit rows={ledgerAudit} />

      <section className="nb-snapshot-panel rounded-2xl border border-border bg-card p-4 sm:p-5" aria-label="Historical account balances">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarClock className="size-5" /></div>
            <div>
              <h2 className="font-semibold text-foreground">Balance on a past date</h2>
              <p className="max-w-lg text-sm text-muted-foreground">Reconstruct account balances from the opening balance and posted transactions. Unlike the current balance, this is a historical snapshot.</p>
            </div>
          </div>
          <form method="get" className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              As of
              <input type="date" name="asOf" required defaultValue={asOf ?? ""} max={format(new Date(), "yyyy-MM-dd")}
                className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground" />
            </label>
            <Button type="submit" size="sm">Calculate</Button>
            {asOf && <Button variant="ghost" size="sm" asChild><Link href="/accounts"><RotateCcw className="size-3.5" /> Clear</Link></Button>}
          </form>
        </div>
        {asOf && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {historicalAccounts.map((a) => (
              <div className="nb-insight-card" key={a.id}>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{a.name}</span><span>{a.currency}</span></div>
                <p className="mt-2 text-lg font-semibold tabular-nums">{a.opened ? formatCurrency(a.amount, a.currency) : "Not yet opened"}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {Object.keys(totalsByCurrency).length > 0 && (
        <section className="nb-account-overview" aria-label="Balances by currency">
          <div className="nb-account-overview-lead">
            <div className="nb-account-overview-icon"><CreditCard className="size-5" /></div>
            <span className="nb-eyebrow">PORTFOLIO OVERVIEW</span>
            <h2 className="text-xl font-semibold tracking-tight">Your accounts, at a glance</h2>
            <p className="text-sm text-muted-foreground">{active.length} active {active.length === 1 ? "account" : "accounts"}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" /> Balances are kept separate by currency</p>
          </div>
          <div className="nb-account-balance-grid">
            {Object.entries(totalsByCurrency).map(([currency, total]) => (
              <div key={currency} className="nb-account-balance-tile">
                <span className="nb-account-balance-label">TOTAL BALANCE <span className="nb-currency-mini">{currency}</span></span>
                <span className="nb-account-balance-value">{formatCurrency(total, currency)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {active.length > 0 && <div className="nb-section-label"><span>ACTIVE ACCOUNTS</span><span>{active.length} total</span></div>}
      {active.length === 0 && archived.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Wallet className="size-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">No accounts yet</p>
            <p className="text-sm text-muted-foreground">
              Add your first account to start tracking transactions.
            </p>
          </div>
          <AddAccountButton />
        </div>
      ) : (
        <div className="nb-account-cards grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Archived
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {archived.map((account) => (
              <AccountCard key={account.id} account={account} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
