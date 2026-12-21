import Link from "next/link";
import { format, subDays } from "date-fns";
import { parseCalendarDate, dayAfter } from "@/lib/finance-guards";
import { Receipt, SlidersHorizontal, ListFilter, ArrowRightLeft } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";

import { requireUser } from "@/server/dal";
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import { AddTransactionButton } from "@/components/transactions/add-transaction-button";
import {
  TransactionsTable,
  type TransactionRow,
} from "@/components/transactions/transactions-table";

export const metadata = { title: "Transactions — Northbook" };

const PAGE_SIZE = 20;

type SearchParams = Promise<{
  account?: string;
  type?: string;
  category?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: string;
}>;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await requireUser();

  const accounts = await db
    .selectFrom("finance_accounts")
    .select(["id", "name", "currency", "icon", "color", "isArchived"])
    .where("userId", "=", user.id)
    .orderBy("createdAt", "asc")
    .execute();

  const categories = await db
    .selectFrom("categories")
    .select(["id", "name", "type"])
    .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
    .orderBy("type", "asc")
    .orderBy("name", "asc")
    .execute();

  const accountOptions = accounts.filter((a) => !a.isArchived);
  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));

  // Never forward invalid user-supplied dates or unbounded page offsets to PG.
  const parsedPage = Number(params.page);
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 100_000
    ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const fromDate = parseCalendarDate(params.from);
  const toDateExclusive = params.to ? dayAfter(params.to) : null;
  const validTypes = ["INCOME", "EXPENSE", "TRANSFER"] as const;
  const filteredType = validTypes.find((type) => type === params.type);
  const safeSearch = params.q?.trim().slice(0, 120).replace(/[\\%_]/g, "\\$&");

  function applyFilters<
    QB extends {
      where: (
        cb: (eb: import("kysely").ExpressionBuilder<import("@/server/db/types.generated").DB, "transactions">) => unknown
      ) => QB;
    },
  >(qb: QB): QB {
    return qb.where((eb) => {
      const parts = [eb("transactions.userId", "=", user.id)];
      if (params.account) parts.push(eb("transactions.accountId", "=", params.account));
      if (filteredType) parts.push(eb("transactions.type", "=", filteredType));
      if (params.category) parts.push(eb("transactions.categoryId", "=", params.category));
      if (safeSearch) {
        parts.push(
          eb.or([
            eb("transactions.merchant", "ilike", `%${safeSearch}%`),
            eb("transactions.description", "ilike", `%${safeSearch}%`),
          ])
        );
      }
      if (fromDate) parts.push(eb("transactions.date", ">=", fromDate));
      if (toDateExclusive) parts.push(eb("transactions.date", "<", toDateExclusive));
      return eb.and(parts);
    }) as QB;
  }

  const baseQuery = applyFilters(
    db
      .selectFrom("transactions")
      .innerJoin("finance_accounts", "finance_accounts.id", "transactions.accountId")
      .leftJoin("categories", "categories.id", "transactions.categoryId")
  );

  const [rowsRaw, countResult] = await Promise.all([
    baseQuery
      .select([
        "transactions.id as id",
        "transactions.type as type",
        "transactions.amount as amount",
        "transactions.currency as currency",
        "transactions.date as date",
        "transactions.merchant as merchant",
        "transactions.description as description",
        "transactions.notes as notes",
        "transactions.tags as tags",
        "transactions.accountId as accountId",
        "finance_accounts.name as accountName",
        "finance_accounts.icon as accountIcon",
        "finance_accounts.color as accountColor",
        "transactions.categoryId as categoryId",
        "categories.name as categoryName",
        "categories.icon as categoryIcon",
        "categories.color as categoryColor",
        "transactions.transferId as transferId",
        "transactions.transferDirection as transferDirection",
      ])
      .orderBy("transactions.date", "desc")
      .orderBy("transactions.id", "desc")
      .limit(PAGE_SIZE)
      .offset(offset)
      .execute(),
    applyFilters(db.selectFrom("transactions"))
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .executeTakeFirst(),
  ]);

  const transferIds = [...new Set(rowsRaw.map((r) => r.transferId).filter((id): id is string => !!id))];
  const transfers = transferIds.length
    ? await db
        .selectFrom("transfers")
        .select(["id", "fromAccountId", "toAccountId", "fromAmount", "toAmount", "description"])
        .where("id", "in", transferIds)
        .execute()
    : [];
  const transferById = new Map(transfers.map((t) => [t.id, t]));

  const rows: TransactionRow[] = rowsRaw.map((r) => {
    const transfer = r.transferId ? transferById.get(r.transferId) : undefined;
    const counterpartyAccountId =
      transfer && r.transferDirection === "OUT" ? transfer.toAccountId : transfer?.fromAccountId;
    return {
      id: r.id,
      type: r.type,
      amount: r.amount,
      currency: r.currency,
      date: new Date(r.date).toISOString(),
      merchant: r.merchant,
      description: r.description,
      notes: r.notes,
      tags: r.tags,
      accountId: r.accountId,
      accountName: r.accountName,
      accountIcon: r.accountIcon,
      accountColor: r.accountColor,
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      categoryIcon: r.categoryIcon,
      categoryColor: r.categoryColor,
      transferId: r.transferId,
      transferDirection: r.transferDirection,
      counterpartyAccountName: counterpartyAccountId
        ? accountNameById.get(counterpartyAccountId) ?? null
        : null,
      transfer: transfer
        ? {
            fromAccountId: transfer.fromAccountId,
            toAccountId: transfer.toAccountId,
            fromAmount: transfer.fromAmount,
            toAmount: transfer.toAmount,
            description: transfer.description,
          }
        : undefined,
    };
  });

  const total = Number(countResult?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function pageHref(targetPage: number) {
    const query: Record<string, string> = {};
    if (params.account) query.account = params.account;
    if (params.type) query.type = params.type;
    if (params.category) query.category = params.category;
    if (params.q) query.q = params.q;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;
    if (targetPage > 1) query.page = String(targetPage);
    return { pathname: "/transactions" as const, query };
  }

  function daysHref(days: number) {
    const today = new Date();
    const query: Record<string, string> = {};
    if (params.account) query.account = params.account;
    if (filteredType) query.type = filteredType;
    if (params.category) query.category = params.category;
    if (params.q) query.q = params.q;
    query.from = format(subDays(today, days - 1), "yyyy-MM-dd");
    query.to = format(today, "yyyy-MM-dd");
    return { pathname: "/transactions" as const, query };
  }

  function typeHref(type: string) {
    const query: Record<string, string> = {};
    if (params.account) query.account = params.account;
    if (params.category) query.category = params.category;
    if (params.q) query.q = params.q;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;
    if (type) query.type = type;
    return { pathname: "/transactions" as const, query };
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="ACTIVITY / 01" title="Transactions"
        description="Your complete money timeline, down to the details."
        icon={Receipt} action={<AddTransactionButton accounts={accountOptions} categories={categories} />} />
      <div className="nb-transaction-overview">
        <div className="flex items-center gap-3">
          <div className="nb-transaction-overview-icon"><ArrowRightLeft className="size-5" /></div>
          <div><p className="text-xs text-muted-foreground">MATCHING ENTRIES</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">{total.toLocaleString()}</p></div>
        </div>
        <p className="text-xs text-muted-foreground">Showing {rows.length} of {total} matching records</p>
      </div>
      <nav className="nb-segmented-tabs" aria-label="Transaction types">
        {[["", "All activity"], ["INCOME", "Income"], ["EXPENSE", "Expenses"], ["TRANSFER", "Transfers"]].map(([type, label]) => (
          <Link key={type || "all"} href={typeHref(type)}
            className={(params.type ?? "") === type ? "nb-segmented-tab is-active" : "nb-segmented-tab"}
            aria-current={(params.type ?? "") === type ? "page" : undefined}>{label}</Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2" aria-label="Quick date filters">
        <span className="mr-1 text-xs text-muted-foreground">Quick range</span>
        {[7, 30, 90].map((days) => (
          <Link key={days} href={daysHref(days)} className="nb-date-preset rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/8">
            Last {days} days
          </Link>
        ))}
      </div>
      <div className="nb-filter-label"><SlidersHorizontal className="size-4" /><span>Fine-tune your activity</span><ListFilter className="ml-auto size-4 opacity-50" /></div>
      <form
        method="get"
        className="nb-filter-panel flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex min-w-40 flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="q">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q}
            placeholder="Merchant or description"
            className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <div className="flex min-w-36 flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="account">
            Account
          </label>
          <select
            id="account"
            name="account"
            defaultValue={params.account ?? ""}
            className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <option value="">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-32 flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="type">
            Type
          </label>
          <select
            id="type"
            name="type"
            defaultValue={params.type ?? ""}
            className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <option value="">All types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
            <option value="TRANSFER">Transfer</option>
          </select>
        </div>
        <div className="flex min-w-36 flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="category">
            Category
          </label>
          <select
            id="category"
            name="category"
            defaultValue={params.category ?? ""}
            className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="from">
            From
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={params.from}
            className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="to">
            To
          </label>
          <input
            id="to"
            name="to"
            type="date"
            defaultValue={params.to}
            className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Apply
          </Button>
          <Button type="button" variant="ghost" size="sm" asChild>
            <Link href="/transactions">Reset</Link>
          </Button>
        </div>
      </form>

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Receipt className="size-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">
              Add an account before recording transactions
            </p>
            <p className="text-sm text-muted-foreground">
              Transactions post against an account&apos;s balance.
            </p>
          </div>
          <Button asChild>
            <Link href="/accounts">Go to accounts</Link>
          </Button>
        </div>
      ) : (
        <>
          <TransactionsTable rows={rows} accounts={accountOptions} categories={categories} />

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} asChild={page > 1}>
                  {page > 1 ? <Link href={pageHref(page - 1)}>Previous</Link> : <span>Previous</span>}
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} asChild={page < totalPages}>
                  {page < totalPages ? <Link href={pageHref(page + 1)}>Next</Link> : <span>Next</span>}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
