const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const a=read('reports/source-audits/NLG-2026Q3-net-bank-loan-movement-R14.json');
const orig=read(a.prior_evidence_ledger), h=a.sources[1].values_vnd,n=a.sources[2].values_vnd;
assert.deepEqual(a.sources[0].values_vnd,h);
for(const x of [h,n])assert.equal(x[0]+x[1]+x[2],x[3]);
assert.equal(h[0],n[0]);assert.equal(h[1]+h[2],a.h1_net_vnd);assert.equal(n[1]+n[2],a.nine_month_net_vnd);
assert.equal(a.nine_month_net_vnd-a.h1_net_vnd,a.quarter_net_vnd);
assert.equal(n[3]-h[3],a.quarter_net_vnd);
assert.equal(orig.q3_derived_cash_exact_vnd.new_borrowings+orig.q3_derived_cash_exact_vnd.borrowing_repayments,a.quarter_net_vnd);
assert.equal(a.quarter_net_vnd+a.quarter_noncontrolling_capital_contributions_vnd+a.quarter_dividends_paid_vnd,a.quarter_cff_vnd);
assert.equal(a.quarter_net_vnd,-145853723008);assert.equal(a.nine_month_net_vnd,-482101217616);
assert.equal(Object.keys(a.checks_vnd).length,9);assert.ok(Object.values(a.checks_vnd).every(v=>v===0));
const rows=read('data/financials-NLG.json').items,r=rows.find(x=>x.period==='2026-Q3');
assert.equal(r.new_borrowings,null);assert.equal(r.borrowing_repayments,null);
assert.equal(r.financing_cash_flow,807788.609853);
const js=fs.readFileSync('assets/app.js','utf8'),start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
const mode={value:'quarter'},ctx=vm.createContext({cashflowBasisSelect:mode,validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:x=>x?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;',ctx);
const field='nlg_net_bank_loan_movement';
assert.equal(Math.round(ctx.calc(r,field,rows,'NLG')*1e6),a.quarter_net_vnd);
assert.equal(ctx.calc(r,'new_borrowings',rows,'NLG'),null);
assert.equal(ctx.calc(r,'borrowing_repayments',rows,'NLG'),null);
assert.equal(ctx.calc(r,field,rows,'BSR'),null);
assert.equal(ctx.calc(rows.find(x=>x.period==='2026-Q2'),field,rows,'NLG'),null);
for(const mutate of [x=>x.source_validation.source_scope='parent_company',x=>x.source_validation.source_scope_verified=false,x=>x.net_borrowing_proceeds_reported=1,x=>x.source_validation.net_bank_loan_comparison.unit='million VND']){
 const bad=structuredClone(r);mutate(bad);assert.equal(ctx.calc(bad,field,rows,'NLG'),null);
}
mode.value='ytd';assert.equal(Math.round(ctx.calc(r,field,rows,'NLG')*1e6),a.nine_month_net_vnd);
assert.equal(Math.round(ctx.calc(r,'new_borrowings',rows,'NLG')*1e6),n[1]);
assert.equal(Math.round(ctx.calc(r,'borrowing_repayments',rows,'NLG')*1e6),n[2]);
console.log('PASS NLG 9 exact net bank loan checks, derived net display, scope and gross quarter quarantine');

const q2=rows.find(x=>x.period==='2026-Q2');
const h1=read('reports/source-audits/NLG-2026Q3-visual-vnd-reviewed-H1.json').h1_reviewed_exact_vnd;
const p=q2.source_validation.r16_reviewed_h1_b03;
for(const [k,n] of Object.entries(p.values_vnd)) {assert.equal(n,h1[k]);assert.equal(Math.round(ctx.calc(q2,k==='cash_beginning_reported_ytd'?'cash_beginning':k,rows,'NLG')*1e6),n,k);}
assert.equal(Math.round(q2.operating_cash_flow_ytd*1e6),-1087390948867);
for(const mutate of [x=>x.source_validation.source_scope='issuer_standalone',x=>x.source_validation.r16_reviewed_h1_b03.values_vnd.cash_ending++,x=>x.source_validation.r16_reviewed_h1_b03.verified_mirror_sha256='invalid']){const bad=structuredClone(q2);mutate(bad);assert.equal(ctx.calc(bad,'operating_cash_flow',rows,'NLG'),null);}
mode.value='quarter';assert.equal(ctx.calc(q2,'operating_cash_flow',rows,'NLG'),null);assert.equal(Math.round(ctx.calc(q2,'investing_cash_flow',rows,'NLG')*1e6),-32836025177);assert.equal(Math.round(ctx.calc(q2,'financing_cash_flow',rows,'NLG')*1e6),-625861955809);
console.log('PASS R16 NLG 16 reviewed H1 B03 fields, first-issued raw immutable, quarter quarantine and existing verified CFI/CFF intact');
