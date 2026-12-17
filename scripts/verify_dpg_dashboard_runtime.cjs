const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const js=fs.readFileSync('assets/app.js','utf8');
const rows=JSON.parse(fs.readFileSync('data/financials-DPG.json','utf8')).items;
const a=js.indexOf('const plxAuditedCashPresentation = '),b=js.indexOf('const displayPeriod = ',a);
assert(a>=0&&b>a);
const ctx=vm.createContext({cashflowBasisSelect:{value:'quarter'},validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(a,b)+';globalThis.calc=cashflowValue;',ctx);
const q2=rows.find(r=>r.period==='2026-Q2'),q3=rows.find(r=>r.period==='2026-Q3');
const fields=['cash_beginning','cash_opening_basis_adjustment','operating_cash_flow','investing_cash_flow','financing_cash_flow','capital_expenditure','dividends_paid','net_cash_change','foreign_exchange_effect'];
for(const k of fields)assert.equal(ctx.calc(q2,k,rows,'DPG'),null,k);
const vnd=x=>Math.round(x*1e6);
assert.equal(vnd(ctx.calc(q3,'operating_cash_flow',rows,'DPG')),318354937094);
assert.equal(vnd(ctx.calc(q3,'cash_beginning',rows,'DPG')),892614846530);
ctx.cashflowBasisSelect.value='ytd';
assert.equal(vnd(ctx.calc(q2,'operating_cash_flow',rows,'DPG')),100013778298);
assert.equal(vnd(ctx.calc(q2,'cash_beginning',rows,'DPG')),711256459555);
assert.equal(vnd(ctx.calc(q3,'operating_cash_flow',rows,'DPG')),194116873361);
console.log('DPG 14 actual cashflowValue runtime assertions passed; isolated function, not browser DOM');

const reviewed = {
 operating_cash_flow_ytd:-124238063733, investing_cash_flow_ytd:-1242516188940,
 financing_cash_flow_ytd:1547622118511, net_cash_change_ytd:180867865838,
 cash_beginning:711746980692, cash_ending:892614846530, foreign_exchange_effect_ytd:0,
 capital_expenditure_ytd:-902692657518, dividends_paid_ytd:-59235900000
};
for(const [k,expected] of Object.entries(reviewed)){
 ctx.cashflowBasisSelect.value='ytd';
 const v=ctx.calc(q2,'dpg_reviewed_h1_'+k,rows,'DPG');
 assert.notEqual(v,null,k);
 assert.equal(vnd(v),expected,k);
 assert.equal(ctx.calc(q2,'dpg_reviewed_h1_'+k,rows,'GEG'),null,k);
 assert.equal(ctx.calc(q3,'dpg_reviewed_h1_'+k,rows,'DPG'),null,k);
 ctx.cashflowBasisSelect.value='quarter';
 assert.equal(ctx.calc(q2,'dpg_reviewed_h1_'+k,rows,'DPG'),null,k);
}
ctx.cashflowBasisSelect.value='ytd';
for(const mutate of [
 p=>p.report_type='BCTC riêng lẻ',
 p=>p.source_validation.scope_validation_required=true,
 p=>p.source_validation.reviewed_h1.sha256='0'.repeat(64),
 p=>p.source_validation.reviewed_h1.values_vnd_except_eps.financing_cash_flow_ytd++,
 p=>p.source_validation.reviewed_h1.values_vnd_except_eps.cash_ending++,
 p=>p.source_validation.reviewed_h1.exact_checks_vnd.cfo=1,
 p=>p.source_validation.reviewed_h1.values_vnd_except_eps.capital_expenditure_ytd=1
]){
 const bad=structuredClone(q2);mutate(bad);
 assert.equal(ctx.calc(bad,'dpg_reviewed_h1_operating_cash_flow_ytd',rows,'DPG'),null);
}
const wrongQ3=structuredClone(q3);wrongQ3.cash_beginning++;
assert.equal(ctx.calc(q2,'dpg_reviewed_h1_cash_ending',[q2,wrongQ3],'DPG'),null);
assert.equal(vnd(ctx.calc(q2,'operating_cash_flow',rows,'DPG')),100013778298);
ctx.cashflowBasisSelect.value='quarter';
for(const k of fields)assert.equal(ctx.calc(q2,k,rows,'DPG'),null,k);
console.log('PASS DPG 9 reviewed H1 YTD comparison rows, 27 wrong-mode/scope/period guards, 8 tamper guards; official quarterly hold unchanged');
