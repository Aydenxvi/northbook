const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
let checks = 0;
function equal(a, b, msg) { assert.deepEqual(a,b,msg); checks++; }
function yes(a,msg) { assert.ok(a,msg); checks++; }
function load(file) {
  const source = fs.readFileSync(path.join(root,file),"utf8");
  const code = ts.transpileModule(source,{fileName:file, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const module = { exports:{} };
  new Function("module","exports","require",code)(module,module.exports,require);
  return module.exports;
}
const cf = load("src/lib/cashflow-projection.ts");
const auth = load("src/lib/cron-auth.ts");
const now = new Date("2026-11-28T12:00:00.000Z");
const e=(d,t,a)=>({date:new Date(d),type:t,amount:a});
equal(cf.parseFixed4("1.2003") + cf.parseFixed4("0.0007"),12010n,"exact 4-place money");
equal(cf.formatFixed4(-12345n),"-1.2345","negative money");
const scenario=cf.projectCashflow("100.0000",[
  e("2026-11-29T13:00:00.000Z","EXPENSE","120.0000"),
  e("2026-12-01T13:00:00.000Z","INCOME","80.0125"),
  e("2026-12-03T13:00:00.000Z","EXPENSE","0.0001"),
],now);
equal(scenario.closingBalance,"60.0124","closing balance");
equal(scenario.lowestBalance,"-20.0000","lowest balance");
equal(scenario.projectedExpenses,"120.0001","outflow");
equal(scenario.projectedIncome,"80.0125","inflow");
equal(scenario.points.length,31,"daily chart points");
equal(scenario.firstNegativeAt,"2026-11-29T13:00:00.000Z","early negative alert");
const concurrent = cf.projectCashflow("0.0000",[
  e("2026-11-29T13:00:00.000Z","EXPENSE","100.0000"),
  e("2026-11-29T13:00:00.000Z","INCOME","100.0000"),
],now);
equal(concurrent.lowestBalance,"0.0000","same-instant event grouping avoids false overdraft");
const empty=cf.projectCashflow("5.0000",[e("2026-11-27T13:00:00.000Z","EXPENSE","50.0000")],now);
equal(empty.closingBalance,"5.0000","overdue excluded");
equal(empty.eventCount,0,"no stale events");
for(const bad of ["0.00001","1e9","12,300",""]) { assert.throws(()=>cf.parseFixed4(bad)); checks++; }
const key="a-production-length-token-that-is-hard-to-guess";
yes(auth.validCronAuthorization(`Bearer ${key}`,key),"valid scheduler secret");
yes(!auth.validCronAuthorization(`Bearer ${key}x`,key),"wrong scheduler secret denied");
yes(!auth.validCronAuthorization(null,key),"missing scheduler secret denied");
yes(!auth.validCronAuthorization(`Bearer ${key}`,undefined),"disabled scheduler denied");
const cron=fs.readFileSync(path.join(root,"src/app/api/cron/recurring/route.ts"),"utf8");
yes(cron.includes('where("users.isDemo", "=", false)'),"demo users excluded from automation");
yes(cron.includes('"Cache-Control": "no-store"'),"scheduler responses never cached");
const readme=fs.readFileSync(path.join(root,"NORTHBOOK_007_RELEASE_NOTES.md"),"utf8");
yes(readme.includes("No database migration"),"upgrade documentation present");
console.log(`Northbook 007 offline smoke: ${checks} assertions passed.`);
