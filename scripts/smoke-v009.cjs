const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require("typescript");
const root = path.resolve(__dirname, '..');
function load(file, requireLocal = require) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const js = ts.transpileModule(text,{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const mod={exports:{}};
  new Function('module','exports','require',js)(mod,mod.exports,requireLocal);
  return mod.exports;
}
const projection=load('src/lib/cashflow-projection.ts');
const pacing=load('src/lib/budget-pacing.ts',id=>id==='@/lib/cashflow-projection'?projection:require(id));
let checked=0;
const b={id:'1',categoryId:'c',categoryName:'Transport',currency:'TRY',limit:'3100.0000',spent:'500.0000'};
function eq(actual,expected){assert.deepEqual(actual,expected);checked++}
function invalid(fn){assert.throws(fn);checked++}
let row=pacing.calculateBudgetPace(b,'2026-01','2026-01-10');
eq(row.status,'on-track');eq(row.remaining,'2600.0000');eq(row.projectedMonthEnd,'1550.0000');eq(row.expectedSpendToDate,'1000.0000');
eq(pacing.calculateBudgetPace({...b,spent:'1500.0000'},'2026-01','2026-01-10').status,'at-risk');
eq(pacing.calculateBudgetPace({...b,spent:'3200.0000'},'2026-01','2026-01-10').status,'over');
eq(pacing.calculateBudgetPace({...b,spent:'0.0000'},'2026-01','2026-01-10').status,'no-spend');
eq(pacing.calculateBudgetPace(b,'2026-01','2026-01-31').projectedMonthEnd,'500.0000');
eq(pacing.calculateBudgetPace({...b,limit:'999999999999.9999',spent:'0.0001'},'2026-02','2026-02-01').remaining,'999999999999.9998');
eq(pacing.calculateBudgetPace(b,'2026-09','2026-11-28').projectedMonthEnd,null);
eq(pacing.calculateBudgetPace(b,'2026-12','2026-11-28').status,'future');
invalid(()=>pacing.calculateBudgetPace(b,'2026-13','2026-11-28'));
invalid(()=>pacing.calculateBudgetPace(b,'2026-02','2026-02-30'));
invalid(()=>pacing.calculateBudgetPace({...b,spent:'-10.0000'},'2026-01','2026-01-20'));
const sorted=pacing.rankBudgetPaces(['100.0000','3300.0000','1800.0000'].map((spent,i)=>pacing.calculateBudgetPace({...b,id:String(i),spent},'2026-01','2026-01-10')));
eq(sorted.map(item=>item.status),['over','at-risk','on-track']);
const dashboard=fs.readFileSync(path.join(root,'src/app/(app)/dashboard/page.tsx'),'utf8');
assert.ok(dashboard.includes('BudgetPulse') && dashboard.includes('monthlyBudgets'));checked++;
const budgets=fs.readFileSync(path.join(root,'src/app/(app)/budgets/page.tsx'),'utf8');
assert.ok(budgets.includes('BudgetPaceSummary') && budgets.includes('addMoney(byCurrency'));checked++;
const guards=load('src/lib/finance-guards.ts');
const csvHelper=load('src/lib/budget-csv.ts',id=>id==='@/lib/finance-guards'?guards:require(id));
const exportRow=pacing.calculateBudgetPace({...b,categoryName:'=SUM("A1")',spent:'100.0001'},'2026-11','2026-11-28');
const csv=csvHelper.serializeBudgetCsv('2026-11',[exportRow]);
eq(csv.startsWith('\uFEFF'),true);
eq(csv.includes('"\'=SUM(""A1"")"'),true);
eq(csv.includes('"3100.0000","100.0001","2999.9999"'),true);
eq(csv.includes('\r\n'),true);
const overCsv=csvHelper.serializeBudgetCsv('2026-11',[pacing.calculateBudgetPace({...b,spent:'3200.0000'},'2026-11','2026-11-28')]);
eq(overCsv.includes('"-100.0000"'),true);
console.log(`Northbook 009 offline smoke: ${checked} assertions passed.`);
