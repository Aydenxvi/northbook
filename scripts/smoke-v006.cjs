/** Dependency-light smoke checks using the installed TypeScript compiler.
 * The recurrence test uses a small UTC date-fns stand-in, not a replacement for
 * Vitest or the full Next.js build. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const projectRoot = path.join(__dirname, "..");
const addDays = (d,n) => { const o = new Date(d); o.setUTCDate(o.getUTCDate() + n); return o; };
const addWeeks = (d,n) => addDays(d,n*7);
const addMonths = (d,n) => {
  const year = d.getUTCFullYear(), month = d.getUTCMonth() + n;
  const first = new Date(Date.UTC(year,month,1,d.getUTCHours(),d.getUTCMinutes()));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth()+1,0)).getUTCDate();
  first.setUTCDate(Math.min(last,d.getUTCDate())); return first;
};
const addYears = (d,n) => addMonths(d,n*12);
const diffDays = (a,b) => Math.round((Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),a.getUTCDate())-Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),b.getUTCDate()))/864e5);
const diffMonths = (a,b) => (a.getUTCFullYear()-b.getUTCFullYear())*12+a.getUTCMonth()-b.getUTCMonth();
const diffYears = (a,b) => a.getUTCFullYear()-b.getUTCFullYear();
const dateFns = { addDays, addWeeks, addMonths, addYears, differenceInCalendarDays:diffDays,
  differenceInCalendarMonths:diffMonths, differenceInCalendarYears:diffYears };

function load(file, injected = {}) {
  const source = fs.readFileSync(path.join(projectRoot,file), "utf8");
  const js = ts.transpileModule(source, { fileName:file, compilerOptions:{ module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  const localRequire = (name) => {
    if (name in injected) return injected[name];
    throw new Error(`Unexpected dependency ${name} in ${file}`);
  };
  const f = new Function("module", "exports", "require", js);
  f(module, module.exports, localRequire);
  return module.exports;
}
let checked = 0;
function ok(test, label) { assert.ok(test,label); checked++; }
const calendar = load("src/lib/recurrence-calendar.ts", {"date-fns": dateFns});
const preview = load("src/lib/recurring-preview.ts", {"@/lib/recurrence-calendar":calendar});
const jan31 = new Date("2026-01-31T00:00:00.000Z");
ok(calendar.advanceByFrequency(jan31,"MONTHLY",jan31).toISOString() === "2026-02-28T00:00:00.000Z", "monthly short-month");
ok(calendar.advanceByFrequency(new Date("2026-02-28T00:00:00.000Z"),"MONTHLY",jan31).toISOString() === "2026-03-31T00:00:00.000Z", "monthly anchor restored");
ok(calendar.firstScheduledAfter(jan31,new Date("2026-02-28T00:00:00.000Z"),"MONTHLY").toISOString() === "2026-03-31T00:00:00.000Z", "reschedule after posted");
ok(calendar.firstScheduledAfter(jan31,new Date("2025-11-11T00:00:00.000Z"),"DAILY").getTime() === jan31.getTime(), "schedule begins after threshold");
const rule = {
  id:"r1", isActive:true, type:"EXPENSE", amount:"120.0000", currency:"TRY", merchant:"Rent",
  description:null, accountName:"Wallet", frequency:"MONTHLY", startDate:jan31,
  nextOccurrence:new Date("2026-11-30T00:00:00.000Z"), endDate:null
};
const now = new Date("2026-11-28T12:00:00.000Z");
const future = preview.previewRecurring([rule],now);
ok(future.length === 1, "future preview within 30 days");
ok(future[0].label === "Rent", "preview description");
ok(preview.previewRecurring([{...rule,isActive:false}],now).length === 0, "paused rule excluded");
ok(preview.previewRecurring([{...rule,endDate:new Date("2026-11-01T00:00:00.000Z")}],now).length === 0, "expired rule excluded");
ok(preview.previewRecurring([{...rule,nextOccurrence:new Date("2027-03-30T00:00:00.000Z")}],now).length === 0, "outside horizon excluded");
const old = preview.previewRecurring([{...rule, frequency:"DAILY", nextOccurrence:new Date("2026-11-25T00:00:00.000Z")}],now);
ok(old.length > 0 && old.every(x=>x.date>=now), "overdue backlog not advertised as upcoming");
ok(preview.previewRecurring([rule],new Date("invalid")).length === 0,"invalid date rejected");
ok(preview.previewRecurring([rule],now,0).length === 0,"invalid window rejected");
// Regression guard: native date fields accept YYYY-MM-DD, not an ISO timestamp.
const recurringForm = fs.readFileSync(path.join(projectRoot, "src/components/recurring/recurring-form-dialog.tsx"),"utf8");
ok(recurringForm.includes('rule?.startDate?.slice(0, 10)'), "start date input normalized");
ok(recurringForm.includes('rule?.endDate?.slice(0, 10)'), "end date input normalized");
console.log(`Northbook 006: ${checked} independent source / schedule smoke checks passed.`);
