-- Initial PostgreSQL schema for Northbook.

-- ── Enums ───────────────────────────────────────────────────────────────

CREATE TYPE "AccountType" AS ENUM ('CASH', 'DEBIT_CARD', 'CREDIT_CARD', 'SAVINGS', 'DIGITAL_WALLET', 'CUSTOM');
CREATE TYPE "CategoryType" AS ENUM ('INCOME', 'EXPENSE');
CREATE TYPE "TransactionType" AS ENUM ('INCOME', 'EXPENSE', 'TRANSFER');
CREATE TYPE "TransferDirection" AS ENUM ('OUT', 'IN');
CREATE TYPE "RecurringFrequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY');
CREATE TYPE "RateSource" AS ENUM ('MANUAL', 'DEMO', 'PROVIDER');

-- ── users ───────────────────────────────────────────────────────────────

CREATE TABLE "users" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "image" TEXT,
  "preferredCurrency" TEXT NOT NULL DEFAULT 'USD',
  "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
  "theme" TEXT NOT NULL DEFAULT 'system',
  "isDemo" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── finance_accounts ────────────────────────────────────────────────────

CREATE TABLE "finance_accounts" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "type" "AccountType" NOT NULL DEFAULT 'CASH',
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "initialBalance" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "currentBalance" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "icon" TEXT NOT NULL DEFAULT 'wallet',
  "color" TEXT NOT NULL DEFAULT '#10b981',
  "isArchived" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "finance_accounts_userId_idx" ON "finance_accounts"("userId");

-- ── categories ──────────────────────────────────────────────────────────

CREATE TABLE "categories" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT REFERENCES "users"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "type" "CategoryType" NOT NULL,
  "icon" TEXT NOT NULL DEFAULT 'tag',
  "color" TEXT NOT NULL DEFAULT '#6b7280',
  "isSystem" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "categories_userId_name_type_key" UNIQUE ("userId", "name", "type")
);
CREATE INDEX "categories_userId_idx" ON "categories"("userId");

-- ── transfers (created before transactions since transactions references it) ──

CREATE TABLE "transfers" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "fromAccountId" TEXT NOT NULL REFERENCES "finance_accounts"("id") ON DELETE CASCADE,
  "toAccountId" TEXT NOT NULL REFERENCES "finance_accounts"("id") ON DELETE CASCADE,
  "fromAmount" DECIMAL(18,4) NOT NULL,
  "fromCurrency" TEXT NOT NULL,
  "toAmount" DECIMAL(18,4) NOT NULL,
  "toCurrency" TEXT NOT NULL,
  "exchangeRate" DECIMAL(18,8) NOT NULL,
  "date" TIMESTAMPTZ NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "transfers_userId_date_idx" ON "transfers"("userId", "date");

-- ── transactions ────────────────────────────────────────────────────────

CREATE TABLE "transactions" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "accountId" TEXT NOT NULL REFERENCES "finance_accounts"("id") ON DELETE CASCADE,
  "categoryId" TEXT REFERENCES "categories"("id") ON DELETE SET NULL,
  "type" "TransactionType" NOT NULL,
  "amount" DECIMAL(18,4) NOT NULL,
  "currency" TEXT NOT NULL,
  "date" TIMESTAMPTZ NOT NULL,
  "merchant" TEXT,
  "description" TEXT,
  "notes" TEXT,
  "tags" TEXT[] NOT NULL DEFAULT '{}',
  "transferGroupId" TEXT,
  "transferDirection" "TransferDirection",
  "transferId" TEXT REFERENCES "transfers"("id") ON DELETE CASCADE,
  "recurringRuleId" TEXT,
  "recurringForDate" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "transactions_recurringRuleId_recurringForDate_key" UNIQUE ("recurringRuleId", "recurringForDate")
);
CREATE INDEX "transactions_userId_date_idx" ON "transactions"("userId", "date");
CREATE INDEX "transactions_accountId_idx" ON "transactions"("accountId");
CREATE INDEX "transactions_categoryId_idx" ON "transactions"("categoryId");
CREATE INDEX "transactions_transferGroupId_idx" ON "transactions"("transferGroupId");

-- ── budgets ─────────────────────────────────────────────────────────────

CREATE TABLE "budgets" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "categoryId" TEXT NOT NULL REFERENCES "categories"("id") ON DELETE CASCADE,
  "amount" DECIMAL(18,4) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "period" TIMESTAMPTZ NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "budgets_userId_categoryId_period_key" UNIQUE ("userId", "categoryId", "period")
);
CREATE INDEX "budgets_userId_period_idx" ON "budgets"("userId", "period");

-- ── savings_goals ───────────────────────────────────────────────────────

CREATE TABLE "savings_goals" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "targetAmount" DECIMAL(18,4) NOT NULL,
  "savedAmount" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "targetDate" TIMESTAMPTZ,
  "icon" TEXT NOT NULL DEFAULT 'piggy-bank',
  "color" TEXT NOT NULL DEFAULT '#10b981',
  "isCompleted" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "savings_goals_userId_idx" ON "savings_goals"("userId");

-- ── savings_allocations ─────────────────────────────────────────────────

CREATE TABLE "savings_allocations" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "goalId" TEXT NOT NULL REFERENCES "savings_goals"("id") ON DELETE CASCADE,
  "amount" DECIMAL(18,4) NOT NULL,
  "date" TIMESTAMPTZ NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "savings_allocations_goalId_idx" ON "savings_allocations"("goalId");

-- ── recurring_rules ─────────────────────────────────────────────────────

CREATE TABLE "recurring_rules" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "accountId" TEXT NOT NULL REFERENCES "finance_accounts"("id") ON DELETE CASCADE,
  "categoryId" TEXT REFERENCES "categories"("id") ON DELETE SET NULL,
  "type" "TransactionType" NOT NULL,
  "amount" DECIMAL(18,4) NOT NULL,
  "currency" TEXT NOT NULL,
  "description" TEXT,
  "merchant" TEXT,
  "frequency" "RecurringFrequency" NOT NULL,
  "startDate" TIMESTAMPTZ NOT NULL,
  "endDate" TIMESTAMPTZ,
  "nextOccurrence" TIMESTAMPTZ NOT NULL,
  "lastGeneratedAt" TIMESTAMPTZ,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "recurring_rules_userId_idx" ON "recurring_rules"("userId");
CREATE INDEX "recurring_rules_nextOccurrence_idx" ON "recurring_rules"("nextOccurrence");

-- Now that recurring_rules exists, attach the FK from transactions:
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_recurringRuleId_fkey"
  FOREIGN KEY ("recurringRuleId") REFERENCES "recurring_rules"("id") ON DELETE SET NULL;

-- ── currency_rates ──────────────────────────────────────────────────────

CREATE TABLE "currency_rates" (
  "id" TEXT PRIMARY KEY,
  "base" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "rate" DECIMAL(18,8) NOT NULL,
  "asOf" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "source" "RateSource" NOT NULL DEFAULT 'MANUAL',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "currency_rates_base_quote_asOf_key" UNIQUE ("base", "quote", "asOf")
);
CREATE INDEX "currency_rates_base_quote_idx" ON "currency_rates"("base", "quote");
