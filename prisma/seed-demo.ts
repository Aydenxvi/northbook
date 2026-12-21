// Rebuild the sample ledger with reproducible balances and transactions.
export {};

process.loadEnvFile?.(".env");

const DEMO_EMAIL = "demo@financetracker.app";
const DEMO_PASSWORD = "DemoPass123";

// Tiny seeded PRNG (mulberry32) so re-seeding produces the same "realistic"
// numbers every time rather than a different random demo on each run.
function makeRng(seed: number) {
  let a = seed;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const { db } = await import("../src/server/db");
  const { newId } = await import("../src/server/db/id");
  const { hashPassword } = await import("../src/lib/password");
  const { toDbString, addMoney } = await import("../src/lib/money");
  const { recomputeAccountBalance } = await import("../src/server/db/balance");

  const rng = makeRng(42);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const amount = (min: number, max: number) =>
    Math.round((min + rng() * (max - min)) * 100) / 100;

  const existingDemo = await db
    .selectFrom("users")
    .select(["id", "isDemo"])
    .where("email", "=", DEMO_EMAIL)
    .executeTakeFirst();

  if (existingDemo && !existingDemo.isDemo) {
    throw new Error("The demo email belongs to a regular account. Seed stopped.");
  }
  if (existingDemo) {
    // onDelete: Cascade on every child table (see prisma/schema.prisma)
    // means deleting the user alone is enough to clear the whole ledger.
    await db.deleteFrom("users")
      .where("id", "=", existingDemo.id)
      .where("isDemo", "=", true)
      .execute();
    console.log("Cleared previous demo user's data.");
  }

  // Demo user
  const userId = newId();
  await db
    .insertInto("users")
    .values({
      id: userId,
      name: "Demo User",
      email: DEMO_EMAIL,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      isDemo: true,
      preferredCurrency: "USD",
    })
    .execute();

  // Accounts (including a second currency)
  const accountDefs = [
    { key: "checking", name: "Main Checking", type: "DEBIT_CARD", currency: "USD", initialBalance: "2500.00", icon: "credit-card", color: "#3b82f6" },
    { key: "savings", name: "Emergency Savings", type: "SAVINGS", currency: "USD", initialBalance: "8000.00", icon: "piggy-bank", color: "#10b981" },
    { key: "credit", name: "Rewards Credit Card", type: "CREDIT_CARD", currency: "USD", initialBalance: "0.00", icon: "credit-card", color: "#ef4444" },
    { key: "cash", name: "Cash Wallet", type: "CASH", currency: "USD", initialBalance: "150.00", icon: "banknote", color: "#f59e0b" },
    { key: "travel", name: "Euro Travel Card", type: "DIGITAL_WALLET", currency: "EUR", initialBalance: "300.00", icon: "wallet", color: "#8b5cf6" },
  ] as const;

  const accountIds: Record<string, string> = {};
  for (const a of accountDefs) {
    const id = newId();
    accountIds[a.key] = id;
    await db
      .insertInto("finance_accounts")
      .values({
        id,
        userId,
        name: a.name,
        type: a.type,
        currency: a.currency,
        initialBalance: a.initialBalance,
        currentBalance: a.initialBalance,
        icon: a.icon,
        color: a.color,
      })
      .execute();
  }

  // System categories (shared, userId = null — seed-categories.ts)
  const categories = await db
    .selectFrom("categories")
    .select(["id", "name", "type"])
    .where("userId", "is", null)
    .execute();

  const categoryByName = (name: string, type: "INCOME" | "EXPENSE") =>
    categories.find((c) => c.name === name && c.type === type)?.id ?? null;

  // A transfer is a `transfers` row plus two linked `transactions` legs
  // sharing a transferGroupId — see src/server/actions/transaction.ts for
  // the same shape used by the real create-transfer server action.
  async function createTransfer(opts: {
    fromKey: string;
    toKey: string;
    fromAmount: number;
    fromCurrency: string;
    toAmount: number;
    toCurrency: string;
    date: Date;
    description: string;
  }) {
    const transferId = newId();
    const transferGroupId = newId();
    const exchangeRate =
      opts.fromCurrency === opts.toCurrency
        ? "1.00000000"
        : (opts.toAmount / opts.fromAmount).toFixed(8);

    await db
      .insertInto("transfers")
      .values({
        id: transferId,
        userId,
        fromAccountId: accountIds[opts.fromKey],
        toAccountId: accountIds[opts.toKey],
        fromAmount: toDbString(opts.fromAmount),
        fromCurrency: opts.fromCurrency,
        toAmount: toDbString(opts.toAmount),
        toCurrency: opts.toCurrency,
        exchangeRate,
        date: opts.date,
        description: opts.description,
      })
      .execute();

    await db
      .insertInto("transactions")
      .values([
        {
          id: newId(),
          userId,
          accountId: accountIds[opts.fromKey],
          categoryId: null,
          type: "TRANSFER",
          amount: toDbString(opts.fromAmount),
          currency: opts.fromCurrency,
          date: opts.date,
          description: opts.description,
          transferGroupId,
          transferDirection: "OUT",
          transferId,
          tags: [],
        },
        {
          id: newId(),
          userId,
          accountId: accountIds[opts.toKey],
          categoryId: null,
          type: "TRANSFER",
          amount: toDbString(opts.toAmount),
          currency: opts.toCurrency,
          date: opts.date,
          description: opts.description,
          transferGroupId,
          transferDirection: "IN",
          transferId,
          tags: [],
        },
      ])
      .execute();
  }

  // Six months of income + expense transactions
  const today = new Date();
  const monthStarts: Date[] = [];
  for (let i = 5; i >= 0; i--) {
    monthStarts.push(new Date(today.getFullYear(), today.getMonth() - i, 1));
  }

  const RECURRING_EXPENSES: Array<{
    merchant: string;
    category: string;
    day: number;
    min: number;
    max: number;
    account: keyof typeof accountIds;
  }> = [
    { merchant: "Skyline Properties", category: "Housing", day: 1, min: 1450, max: 1450, account: "checking" },
    { merchant: "City Power & Water", category: "Utilities", day: 4, min: 85, max: 140, account: "checking" },
    { merchant: "Netflix", category: "Subscriptions", day: 6, min: 15.49, max: 15.49, account: "credit" },
    { merchant: "Spotify", category: "Subscriptions", day: 6, min: 11.99, max: 11.99, account: "credit" },
    { merchant: "Metro Transit Pass", category: "Transportation", day: 2, min: 75, max: 75, account: "checking" },
  ];

  const VARIABLE_EXPENSES: Array<{
    merchants: string[];
    category: string;
    account: keyof typeof accountIds;
    perMonth: [number, number];
    amountRange: [number, number];
  }> = [
    { merchants: ["Whole Foods", "Trader Joe's", "Local Market"], category: "Food & Dining", account: "credit", perMonth: [6, 10], amountRange: [12, 85] },
    { merchants: ["Corner Bistro", "Sushi House", "Taco Spot", "Coffee Roasters"], category: "Food & Dining", account: "cash", perMonth: [4, 8], amountRange: [8, 60] },
    { merchants: ["Rideshare", "Gas Station"], category: "Transportation", account: "credit", perMonth: [2, 5], amountRange: [15, 55] },
    { merchants: ["Cinema City", "Steam", "Concert Hall"], category: "Entertainment", account: "credit", perMonth: [1, 3], amountRange: [20, 90] },
    { merchants: ["Online Store", "Mall Outlet", "Bookshop"], category: "Shopping", account: "credit", perMonth: [1, 4], amountRange: [25, 180] },
    { merchants: ["Pharmacy", "Clinic Copay"], category: "Healthcare", account: "checking", perMonth: [0, 2], amountRange: [15, 120] },
  ];

  let txCount = 0;

  for (const monthStart of monthStarts) {
    const year = monthStart.getFullYear();
    const month = monthStart.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let creditSpendThisMonth = 0;

    // ATM cash withdrawal at the start of the month, so the cash wallet
    // has funds for the day-to-day cash spending generated below.
    {
      const date = new Date(year, month, 1);
      if (date <= today) {
        await createTransfer({
          fromKey: "checking",
          toKey: "cash",
          fromAmount: 300,
          fromCurrency: "USD",
          toAmount: 300,
          toCurrency: "USD",
          date,
          description: "ATM withdrawal",
        });
      }
    }

    // Salary income — 1st and 15th.
    for (const day of [1, 15]) {
      const date = new Date(year, month, day);
      if (date > today) continue;
      await db
        .insertInto("transactions")
        .values({
          id: newId(),
          userId,
          accountId: accountIds.checking,
          categoryId: categoryByName("Salary", "INCOME"),
          type: "INCOME",
          amount: toDbString(2850),
          currency: "USD",
          date,
          merchant: "Northwind Co.",
          description: "Payroll deposit",
          tags: ["salary"],
        })
        .execute();
      txCount++;
    }

    // Occasional freelance income.
    if (rng() < 0.4) {
      const day = Math.min(1 + Math.floor(rng() * daysInMonth), daysInMonth);
      const date = new Date(year, month, day);
      if (date <= today) {
        await db
          .insertInto("transactions")
          .values({
            id: newId(),
            userId,
            accountId: accountIds.checking,
            categoryId: categoryByName("Freelance", "INCOME"),
            type: "INCOME",
            amount: toDbString(amount(200, 900)),
            currency: "USD",
            date,
            merchant: "Freelance client",
            description: "Contract work",
            tags: [],
          })
          .execute();
        txCount++;
      }
    }

    // Fixed recurring-style expenses.
    for (const rec of RECURRING_EXPENSES) {
      const date = new Date(year, month, Math.min(rec.day, daysInMonth));
      if (date > today) continue;
      const spent = amount(rec.min, rec.max);
      await db
        .insertInto("transactions")
        .values({
          id: newId(),
          userId,
          accountId: accountIds[rec.account],
          categoryId: categoryByName(rec.category, "EXPENSE"),
          type: "EXPENSE",
          amount: toDbString(spent),
          currency: "USD",
          date,
          merchant: rec.merchant,
          description: null,
          tags: [],
        })
        .execute();
      txCount++;
      if (rec.account === "credit") creditSpendThisMonth += spent;
    }

    // Variable day-to-day spending.
    for (const group of VARIABLE_EXPENSES) {
      const count =
        group.perMonth[0] +
        Math.floor(rng() * (group.perMonth[1] - group.perMonth[0] + 1));
      for (let i = 0; i < count; i++) {
        const day = Math.min(1 + Math.floor(rng() * daysInMonth), daysInMonth);
        const date = new Date(year, month, day);
        if (date > today) continue;
        const spent = amount(group.amountRange[0], group.amountRange[1]);
        await db
          .insertInto("transactions")
          .values({
            id: newId(),
            userId,
            accountId: accountIds[group.account],
            categoryId: categoryByName(group.category, "EXPENSE"),
            type: "EXPENSE",
            amount: toDbString(spent),
            currency: "USD",
            date,
            merchant: pick(group.merchants),
            description: null,
            tags: [],
          })
          .execute();
        txCount++;
        if (group.account === "credit") creditSpendThisMonth += spent;
      }
    }

    // Pay the credit card statement in full near month end — otherwise
    // the card would just accumulate debt forever, which isn't how a
    // "realistic" demo ledger should look.
    if (creditSpendThisMonth > 0) {
      const date = new Date(year, month, Math.min(28, daysInMonth));
      if (date <= today) {
        await createTransfer({
          fromKey: "checking",
          toKey: "credit",
          fromAmount: Math.round(creditSpendThisMonth * 100) / 100,
          fromCurrency: "USD",
          toAmount: Math.round(creditSpendThisMonth * 100) / 100,
          toCurrency: "USD",
          date,
          description: "Credit card payment",
        });
      }
    }
  }

  console.log(`Seeded ${txCount} income/expense transactions.`);

  // A one-off same-currency transfer (Checking -> Savings top-up)
  await createTransfer({
    fromKey: "checking",
    toKey: "savings",
    fromAmount: 500,
    fromCurrency: "USD",
    toAmount: 500,
    toCurrency: "USD",
    date: new Date(today.getFullYear(), today.getMonth(), 3),
    description: "Monthly savings top-up",
  });

  // A cross-currency transfer (Checking USD -> Euro Travel Card)
  await createTransfer({
    fromKey: "checking",
    toKey: "travel",
    fromAmount: 300,
    fromCurrency: "USD",
    toAmount: 300 * 0.92, // 1 USD -> 0.92 EUR, demo rate
    toCurrency: "EUR",
    date: new Date(today.getFullYear(), today.getMonth(), 10),
    description: "Funding the EUR travel card",
  });

  // Recompute every account's balance from its ledger
  await db.transaction().execute(async (trx) => {
    for (const id of Object.values(accountIds)) {
      await recomputeAccountBalance(trx, id);
    }
  });

  // Budgets for the current month
  const periodStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const budgetDefs: Array<{ category: string; amount: number }> = [
    { category: "Food & Dining", amount: 550 },
    { category: "Transportation", amount: 200 },
    { category: "Entertainment", amount: 120 },
    { category: "Shopping", amount: 250 },
    { category: "Utilities", amount: 150 },
  ];
  for (const b of budgetDefs) {
    const categoryId = categoryByName(b.category, "EXPENSE");
    if (!categoryId) continue;
    await db
      .insertInto("budgets")
      .values({
        id: newId(),
        userId,
        categoryId,
        amount: toDbString(b.amount),
        currency: "USD",
        period: periodStart,
      })
      .execute();
  }
  console.log(`Seeded ${budgetDefs.length} monthly budgets.`);

  // Savings goals with allocations
  const goalDefs = [
    {
      name: "Emergency Fund",
      description: "3 months of living expenses, kept liquid.",
      targetAmount: 10000,
      icon: "piggy-bank",
      color: "#10b981",
      targetDate: new Date(today.getFullYear() + 1, 0, 1),
      allocations: [
        { amount: 2000, monthsAgo: 5 },
        { amount: 1500, monthsAgo: 3 },
        { amount: 1000, monthsAgo: 1 },
      ],
    },
    {
      name: "Japan Trip",
      description: "Two weeks in spring — flights, rail pass, hotels.",
      targetAmount: 4000,
      icon: "plane",
      color: "#0ea5e9",
      targetDate: new Date(today.getFullYear() + 1, 3, 1),
      allocations: [
        { amount: 500, monthsAgo: 4 },
        { amount: 500, monthsAgo: 2 },
      ],
    },
  ];

  for (const g of goalDefs) {
    const goalId = newId();
    const savedAmount = g.allocations.reduce(
      (sum, a) => addMoney(sum, a.amount).toString(),
      "0"
    );
    await db
      .insertInto("savings_goals")
      .values({
        id: goalId,
        userId,
        name: g.name,
        description: g.description,
        targetAmount: toDbString(g.targetAmount),
        savedAmount: toDbString(savedAmount),
        currency: "USD",
        targetDate: g.targetDate,
        icon: g.icon,
        color: g.color,
      })
      .execute();

    for (const a of g.allocations) {
      const date = new Date(
        today.getFullYear(),
        today.getMonth() - a.monthsAgo,
        5
      );
      await db
        .insertInto("savings_allocations")
        .values({
          id: newId(),
          userId,
          goalId,
          amount: toDbString(a.amount),
          date,
          note: null,
        })
        .execute();
    }
  }
  console.log(`Seeded ${goalDefs.length} savings goals with allocations.`);

  // Recurring-payment rule definitions
  const nextOfMonth = (day: number) => {
    const d = new Date(today.getFullYear(), today.getMonth(), day);
    if (d <= today) d.setMonth(d.getMonth() + 1);
    return d;
  };

  const recurringDefs = [
    {
      account: "checking" as const,
      category: "Salary",
      type: "INCOME" as const,
      amount: 2850,
      merchant: "Northwind Co.",
      description: "Payroll deposit",
      frequency: "MONTHLY" as const,
      day: 1,
    },
    {
      account: "checking" as const,
      category: "Housing",
      type: "EXPENSE" as const,
      amount: 1450,
      merchant: "Skyline Properties",
      description: "Rent",
      frequency: "MONTHLY" as const,
      day: 1,
    },
    {
      account: "credit" as const,
      category: "Subscriptions",
      type: "EXPENSE" as const,
      amount: 15.49,
      merchant: "Netflix",
      description: null,
      frequency: "MONTHLY" as const,
      day: 6,
    },
  ];

  for (const r of recurringDefs) {
    const type: "INCOME" | "EXPENSE" = r.type;
    await db
      .insertInto("recurring_rules")
      .values({
        id: newId(),
        userId,
        accountId: accountIds[r.account],
        categoryId: categoryByName(r.category, type),
        type: r.type,
        amount: toDbString(r.amount),
        currency: "USD",
        description: r.description,
        merchant: r.merchant,
        frequency: r.frequency,
        startDate: monthStarts[0],
        nextOccurrence: nextOfMonth(r.day),
        isActive: true,
      })
      .execute();
  }
  console.log(`Seeded ${recurringDefs.length} recurring rules.`);

  // Demo exchange rates (clearly labeled, not live)
  const rateDefs: Array<[string, string, number]> = [
    ["EUR", "USD", 1.087],
    ["USD", "EUR", 0.92],
    ["GBP", "USD", 1.27],
    ["TRY", "USD", 0.029],
    ["KGS", "USD", 0.0115],
  ];
  for (const [base, quote, rate] of rateDefs) {
    await db
      .insertInto("currency_rates")
      .values({
        id: newId(),
        base,
        quote,
        rate: toDbString(rate),
        source: "DEMO",
      })
      .execute();
  }
  console.log(`Seeded ${rateDefs.length} demo currency rates.`);

  console.log("\nDemo account ready:");
  console.log(`  email:    ${DEMO_EMAIL}`);
  console.log(`  password: ${DEMO_PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
