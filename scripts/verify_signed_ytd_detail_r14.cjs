const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const proof=read('reports/source-audits/GEG-IDC-2026-signed-ytd-detail-R14.json');
const rows={GEG:read('data/financials-GEG.json').items,IDC:read('data/financials-IDC.json').items};
const js=fs.readFileSync('assets/app.js','utf8');
const start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
assert.ok(start>=0&&end>start);
const mode={value:'ytd'};
const ctx=vm.createContext({cashflowBasisSelect:mode,validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:x=>x?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;',ctx);
let cells=0,groups=0,blocked=0,newCells=0;
for(const e of proof.entries){
 const r=rows[e.ticker].find(x=>x.period===e.period&&x.report_type.startsWith('BCTC hợp nhất'));
 const p=r.source_validation.signed_b03_ytd_detail;
 assert.deepEqual(p.groups,e.groups);assert.equal(p.source_pdf_sha256,e.source_pdf_sha256);
 for(const g of Object.values(e.groups)){
  assert.equal(Math.round(r[g.total_key]*1e6),g.total_vnd);
  assert.equal(Object.values(g.fields).reduce((s,f)=>s+f.vnd,0),g.total_vnd);groups++;
  for(const [concept,f] of Object.entries(g.fields)){
   assert.equal(Math.round(r[f.key]*1e6),f.vnd);
   assert.ok(r.financial_line_items_manually_verified_fields.includes(f.key));
   mode.value='ytd';
   const value=ctx.calc(r,'signed_ytd_detail_'+concept,rows[e.ticker],e.ticker);
   assert.notEqual(value,null);assert.equal(Math.round(value*1e6),f.vnd);
   cells++;if(!['capex','dividends'].includes(concept))newCells++;
   mode.value='quarter';assert.equal(ctx.calc(r,'signed_ytd_detail_'+concept,rows[e.ticker],e.ticker),null);blocked++;
  }
 }
 mode.value='ytd';
 const key='signed_ytd_detail_borrowings';
 for(const mutate of [r=>r.report_type='BCTC riêng lẻ',r=>r.source_validation.scope_validation_required=true,r=>r.source_validation.source_scope='parent_company',r=>r.source_validation.signed_b03_ytd_detail.unit='million VND',r=>r.source_validation.signed_b03_ytd_detail.source_pdf_sha256='invalid',r=>r.financial_line_items_rejected_fields.push(p.groups.financing.fields.borrowings.key),r=>r[p.groups.financing.fields.borrowings.key]+=0.000001,r=>r.source_validation.signed_b03_ytd_detail.groups.financing.fields.borrowings.vnd+=1]){
  const bad=structuredClone(r);mutate(bad);assert.equal(ctx.calc(bad,key,rows[e.ticker],e.ticker),null);
 }
 assert.equal(ctx.calc(r,key,rows[e.ticker],e.ticker==='IDC'?'GEG':'IDC'),null);
}
assert.equal(groups,20);assert.equal(cells,119);assert.equal(newCells,109);assert.equal(blocked,119);
for(const ticker of ['GEG','IDC']){
 mode.value='quarter';const r=rows[ticker].find(x=>x.period==='2026-Q2');
 for(const k of ['operating_cash_flow','investing_cash_flow','financing_cash_flow'])assert.equal(ctx.calc(r,k,rows[ticker],ticker),null);
}
console.log('PASS GEG/IDC 119 exact signed YTD cells (109 new display cells), 20 group checks, 119 quarter gates and tamper/scope guards');
