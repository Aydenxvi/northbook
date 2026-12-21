/**
 * Seeds the shared system categories (userId = null) that every account —
 * real or demo — sees automatically. Idempotent: safe to run repeatedly.
 *
 * Run with: npm run db:seed
 */
process.loadEnvFile?.(".env");

async function main() {
  // Dynamic import so DATABASE_URL is loaded before db/index.ts reads it
  // (static imports are hoisted above the loadEnvFile call above).
  const { db } = await import("../src/server/db");
  const { newId } = await import("../src/server/db/id");
  const { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } =
    await import("../src/lib/constants");

  const existing = await db
    .selectFrom("categories")
    .select(["name", "type"])
    .where("userId", "is", null)
    .execute();

  const existingKey = new Set(existing.map((c) => `${c.type}:${c.name}`));

  const rows = [
    ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c, type: "EXPENSE" as const })),
    ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, type: "INCOME" as const })),
  ].filter((c) => !existingKey.has(`${c.type}:${c.name}`));

  if (rows.length === 0) {
    console.log("System categories already seeded. Nothing to do.");
    return;
  }

  await db
    .insertInto("categories")
    .values(
      rows.map((c) => ({
        id: newId(),
        userId: null,
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
        isSystem: true,
      }))
    )
    .execute();

  console.log(`Seeded ${rows.length} system categories.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
