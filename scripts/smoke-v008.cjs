const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
let checks = 0;
function yes(value, label) { assert.ok(value, label); checks++; }
function eq(value, expected, label) { assert.deepEqual(value, expected, label); checks++; }
function load(file, localRequire = require) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const compiled = ts.transpileModule(source, { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", compiled)(mod, mod.exports, localRequire);
  return mod.exports;
}
const forecast = load("src/lib/cashflow-projection.ts");
const heat = load("src/lib/spending-heatmap.ts", (id) => id === "@/lib/cashflow-projection" ? forecast : require(id));
const now = "2026-11-28";
const empty = heat.buildSpendingHeatmap([], now);
eq(empty.cells.length, 91, "91 calendar cells");
eq(new Date(`${empty.cells[0].day}T00:00:00Z`).getUTCDay(), 0, "starts Sunday");
eq(empty.cells.at(-1).day, now, "ends today on Saturday");
eq(empty.total, "0.0000", "empty total");
eq(empty.activeDays, 0, "no active expense days");
eq(empty.maxDay, null, "no arbitrary peak");
const spending = heat.buildSpendingHeatmap([
  { day: now, amount: "0.1000" }, { day: now, amount: "0.2000" },
  { day: "2026-11-27", amount: "19.0001" }, { day: "2020-01-01", amount: "40.0000" },
  { day: "2026-11-29", amount: "500.0000" },
], now);
eq(spending.total, "19.3001", "decimal precision");
eq(spending.transactionCount, 3, "ignores non-visible transactions");
eq(spending.activeDays, 2, "two active days");
eq(spending.maxDay.day, "2026-11-27", "highest day");
eq(spending.cells.find(d => d.day === now).amount, "0.3000", "same-day sum exact");
for (const [today, entries] of [["2026-02-30", []], [now, [{ day: now, amount: "-5.0000" }]], [now, [{ day: "2026-13-01", amount: "1.0000" }]]]) {
  assert.throws(() => heat.buildSpendingHeatmap(entries, today)); checks++;
}
const ruleSource = fs.readFileSync(path.join(root, "src/lib/recurring-preview.ts"), "utf8");
yes(ruleSource.includes("if (occurrence <= now) continue;"), "stale payment rule omitted from preview");
const recurringPage = fs.readFileSync(path.join(root, "src/app/(app)/recurring/page.tsx"), "utf8");
yes(recurringPage.includes("RecurringCalendar") && recurringPage.includes("calendarDay: format"), "calendar uses server date grouping");
const analyticsPage = fs.readFileSync(path.join(root, "src/app/(app)/analytics/page.tsx"), "utf8");
yes(analyticsPage.includes("SpendingHeatmap") && analyticsPage.includes("currentExpenseTx.map"), "expense calendar uses authenticated currency-filtered rows");
const ui = fs.readFileSync(path.join(root, "src/components/analytics/spending-heatmap.tsx"), "utf8");
yes(ui.includes("/transactions?type=EXPENSE&from=${active.day}&to=${active.day}"), "day links preserve expense filters");
const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
yes(css.includes(".nb-heatmap-cell:focus-visible") && css.includes("@media (prefers-reduced-motion:reduce)"), "keyboard and reduced motion support");
console.log(`Northbook 008 offline smoke: ${checks} assertions passed.`);
