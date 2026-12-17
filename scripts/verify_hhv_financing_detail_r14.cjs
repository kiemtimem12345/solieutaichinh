const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const a=read('reports/source-audits/HHV-2026Q2-financing-three-signed-sources.json');
const d=read('reports/source-audits/DPG-2026Q2-original-financing-R14.json');
const sum=x=>Object.values(x).reduce((s,v)=>s+v,0);
for(const s of Object.values(a.sources))assert.equal(sum(s.components),s.cff);
assert.deepEqual(a.sources.q2.components,a.sources.reviewed.components);
for(const k of Object.keys(a.quarter_components_vnd))assert.equal(a.quarter_components_vnd[k],a.sources.q2.components[k]-a.sources.q1.components[k]);
assert.equal(sum(a.quarter_components_vnd),-304155088578);
assert.ok(Object.values(d.checks).every(v=>v===0));
for(const k of Object.keys(d.original_q1.cff))assert.equal(d.quarter_financing_arithmetic[k],d.original_h1.cff[k]-d.original_q1.cff[k]);
assert.equal(sum(d.quarter_financing_arithmetic),573892374947);
assert.equal(d.original_quarter_cff-d.reviewed_quarter_cff_candidate,29659879522);
assert.ok(d.original_q1.cfi['24']<0&&d.original_h1.cfi['24']<0);
assert.equal(d.production_eligible,false);
const rows=read('data/financials-HHV.json').items;
const row=rows.find(x=>x.period==='2026-Q2');
const js=fs.readFileSync('assets/app.js','utf8'),start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
assert.ok(start>=0&&end>start);
const mode={value:'quarter'};
const ctx=vm.createContext({cashflowBasisSelect:mode,validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:x=>x?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;',ctx);
const keys={'31':'share_issue_proceeds','33':'new_borrowings','34':'borrowing_repayments','35':'finance_lease_principal_repayments'};
for(const [basis,values] of [['quarter',a.quarter_components_vnd],['ytd',a.sources.q2.components]]){
 mode.value=basis;
 for(const [code,key] of Object.entries(keys))assert.equal(Math.round(ctx.calc(row,'hhv_financing_detail_'+key,rows,'HHV')*1e6),values[code]);
}
mode.value='quarter';
assert.equal(ctx.calc(row,'operating_cash_flow',rows,'HHV'),null);
assert.equal(ctx.calc(row,'investing_cash_flow',rows,'HHV'),null);
assert.equal(ctx.calc(row,'hhv_financing_detail_new_borrowings',rows,'DPG'),null);
assert.equal(ctx.calc(rows.find(x=>x.period==='2026-Q1'),'hhv_financing_detail_new_borrowings',rows,'HHV'),null);
for(const mutate of [x=>x.source_validation.source_scope='parent_company',x=>x.source_validation.hhv_financing_detail.quarter_vnd.new_borrowings+=1,x=>x.source_validation.hhv_financing_detail.unit='million VND']){
 const bad=structuredClone(row);mutate(bad);assert.equal(ctx.calc(bad,'hhv_financing_detail_new_borrowings',rows,'HHV'),null);
}
console.log('PASS HHV eight exact financing detail cells and quarantine; DPG seven exact original checks, distinct reviewed basis');
