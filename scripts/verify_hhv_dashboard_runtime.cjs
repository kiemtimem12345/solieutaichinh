const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const js=fs.readFileSync('assets/app.js','utf8');
const rows=JSON.parse(fs.readFileSync('data/financials-HHV.json','utf8')).items;
const a=js.indexOf('const plxAuditedCashPresentation = '),b=js.indexOf('const displayPeriod = ',a);
assert(a>=0&&b>a);
const ctx=vm.createContext({cashflowBasisSelect:{value:'quarter'},validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:()=>false,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(a,b)+';globalThis.calc=cashflowValue;',ctx);
const q2=rows.find(r=>r.period==='2026-Q2'),q3=rows.find(r=>r.period==='2026-Q3');
const fields=['cash_beginning','cash_opening_basis_adjustment','operating_cash_flow','investing_cash_flow','financing_cash_flow','capital_expenditure','dividends_paid','net_cash_change','foreign_exchange_effect'];
for(const k of fields.filter(k=>k!=='financing_cash_flow'))assert.equal(ctx.calc(q2,k,rows,'HHV'),null,k);
assert.equal(Math.round(ctx.calc(q2,'financing_cash_flow',rows,'HHV')*1e6),-304155088578);
const bad=JSON.parse(JSON.stringify(q2));bad.source_validation.quarter_cashflow_verified_partial_vnd.financing_cash_flow=0;assert.equal(ctx.calc(bad,'financing_cash_flow',rows,'HHV'),null);
assert.equal(ctx.calc(q2,'financing_cash_flow',rows,'DPG'),null);
const vnd=x=>Math.round(x*1e6);
assert.equal(vnd(ctx.calc(q3,'operating_cash_flow',rows,'HHV')),186951668944);
assert.equal(vnd(ctx.calc(q3,'cash_beginning',rows,'HHV')),493807311370);
ctx.cashflowBasisSelect.value='ytd';
assert.equal(vnd(ctx.calc(q2,'operating_cash_flow',rows,'HHV')),621021245868);
assert.equal(vnd(ctx.calc(q2,'cash_beginning',rows,'HHV')),571735568582);
assert.equal(vnd(ctx.calc(q3,'operating_cash_flow',rows,'HHV')),807972914812);
console.log('HHV 14 actual cashflowValue runtime assertions passed; isolated function, not browser DOM');

const canonical=q2.source_validation.r16_reviewed_h1_b03.values_vnd;
for(const [k,n] of Object.entries({"operating_cash_flow":621021245868,"investing_cash_flow":-612012459808,"financing_cash_flow":-86937043272,"net_cash_change":-77928257212,"cash_beginning":571735568582,"cash_ending":493807311370,"foreign_exchange_effect":0,"capital_expenditure":-17459038367,"dividends_paid":0}))assert.equal(vnd(ctx.calc(q2,k,rows,'HHV')),n,k);
assert.equal(q2.operating_cash_flow_ytd,620555.019493);
for(const mutate of [x=>x.source_validation.source_scope='parent_company',x=>x.source_validation.r16_reviewed_h1_b03.values_vnd.cash_ending++,x=>x.source_validation.r16_reviewed_h1_b03.source_pdf_sha256='invalid']){const b=structuredClone(q2);mutate(b);assert.equal(ctx.calc(b,'operating_cash_flow',rows,'HHV'),null);}
ctx.cashflowBasisSelect.value='quarter';assert.equal(vnd(ctx.calc(q2,'financing_cash_flow',rows,'HHV')),-304155088578);assert.equal(ctx.calc(q2,'operating_cash_flow',rows,'HHV'),null);assert.equal(ctx.calc(q2,'investing_cash_flow',rows,'HHV'),null);
console.log('PASS HHV reviewed H1 nine values; original raw and quarter gates preserved');
