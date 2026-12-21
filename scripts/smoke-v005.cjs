/** Lightweight test for pure guards and saved-motion types. Requires TypeScript (npm install). */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
function loadPure(file) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(`(function(module,exports){${js}\n})`, {})(module, module.exports);
  return module.exports;
}
const { normalizeMoneyInput, parseCalendarDate, dayAfter, safeSpreadsheetCell } = loadPure("src/lib/finance-guards.ts");
const { isMotionMode, MOTION_MODES } = loadPure("src/lib/motion-preferences.ts");
let passed = 0;
function check(condition, message) { assert.ok(condition, message); passed++; }
check(normalizeMoneyInput("12.3456") === "12.3456", "Four-place precision");
check(normalizeMoneyInput("00012.3400") === "12.34", "Decimal normalization");
for (const bad of ["1e3", "1.23456", "-2", "0", "1,000", "NaN"]) check(normalizeMoneyInput(bad) === null, `Invalid money ${bad}`);
check(normalizeMoneyInput("-2.01", { allowNegative: true }) === "-2.01", "Negative allowed when requested");
check(parseCalendarDate("2024-02-29")?.toISOString() === "2024-02-29T00:00:00.000Z", "Leap day valid");
for (const bad of ["2026-02-29", "2026-13-01", "2026-11-31", "yesterday", "2026-11-01T12:00:00Z"]) check(parseCalendarDate(bad) === null, `Invalid date ${bad}`);
const upper = dayAfter("2026-11-11");
check(upper?.toISOString() === "2026-11-12T00:00:00.000Z", "Exclusive upper bound");
check(new Date("2026-11-11T23:59:59.999Z") < upper, "End-date inclusive");
check(safeSpreadsheetCell("=1+1") === "'=1+1", "CSV formula guard");
for (const value of MOTION_MODES) check(isMotionMode(value), `Motion mode ${value}`);
check(!isMotionMode("disco"), "Invalid motion modes rejected");
check(!isMotionMode(null), "Null motion mode rejected");
console.log(`Northbook 005: ${passed} pure-function smoke assertions passed.`);
