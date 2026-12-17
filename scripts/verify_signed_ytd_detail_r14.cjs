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
const reviewed=read('reports/source-audits/GEG-2026H1-user-uploaded-reviewed-note37-current-cashflow-version.json').r16_reviewed_b03_exact;
const reviewedConcepts={"pretax":"01","depreciation":"02","provisions":"03","fx_revaluation":"04","investment_gains":"05","interest_expense":"06","before_wc":"08","receivables":"09","inventory":"10","payables":"11","prepaid":"12","interest_paid":"14","taxes_paid":"15","other_operating_paid":"17","capex":"21","disposal":"22","loans_out":"23","loans_in":"24","equity_investment":"25","equity_divestment":"26","interest_dividends_received":"27","share_issue":"31","borrowings":"33","repayments":"34","lease_repayments":"35","dividends":"36"};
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
   assert.notEqual(value,null);assert.equal(Math.round(value*1e6),e.ticker==='GEG'&&e.period==='2026-Q2'?reviewed.values_by_code_vnd[reviewedConcepts[concept]]:f.vnd);
   cells++;if(!['capex','dividends'].includes(concept))newCells++;
   mode.value='quarter';assert.equal(ctx.calc(r,'signed_ytd_detail_'+concept,rows[e.ticker],e.ticker),null);blocked++;
  }
 }
 mode.value='ytd';
 const key='signed_ytd_detail_borrowings';
 if(e.ticker==='GEG'&&e.period==='2026-Q2'){
  assert.deepEqual(r.source_validation.r16_reviewed_h1_b03,reviewed);
  for(const mutate of [r=>r.report_type='BCTC riêng lẻ',r=>r.source_validation.scope_validation_required=true,r=>r.source_validation.source_scope='parent_company',r=>r.source_validation.r16_reviewed_h1_b03.unit='million VND',r=>r.source_validation.r16_reviewed_h1_b03.uploaded_pdf_sha256='invalid',r=>r.source_validation.r16_reviewed_h1_b03.values_by_code_vnd['33']++]){const bad=structuredClone(r);mutate(bad);assert.equal(ctx.calc(bad,key,rows[e.ticker],e.ticker),null);}
 }else for(const mutate of [r=>r.report_type='BCTC riêng lẻ',r=>r.source_validation.scope_validation_required=true,r=>r.source_validation.source_scope='parent_company',r=>r.source_validation.signed_b03_ytd_detail.unit='million VND',r=>{r.source_validation.signed_b03_ytd_detail.source_pdf_sha256='invalid';r.source_validation.signed_b03_ytd_detail.source_identity_kind='invalid';},r=>{r.financial_line_items_rejected_fields=[...(r.financial_line_items_rejected_fields||[]),p.groups.financing.fields.borrowings.key];},r=>r[p.groups.financing.fields.borrowings.key]+=0.000001,r=>r.source_validation.signed_b03_ytd_detail.groups.financing.fields.borrowings.vnd+=1]){
  const bad=structuredClone(r);mutate(bad);assert.equal(ctx.calc(bad,key,rows[e.ticker],e.ticker),null);
 }
 assert.equal(ctx.calc(r,key,rows[e.ticker],e.ticker==='IDC'?'GEG':'IDC'),null);
}
assert.equal(groups,24);assert.equal(cells,145);assert.equal(newCells,133);assert.equal(blocked,145);
for(const ticker of ['GEG','IDC']){
 mode.value='quarter';const r=rows[ticker].find(x=>x.period==='2026-Q2');
 for(const k of ['operating_cash_flow','investing_cash_flow','financing_cash_flow'])assert.equal(ctx.calc(r,k,rows[ticker],ticker),null);
}
const geg=rows.GEG.find(r=>r.period==='2026-Q3'&&r.report_type.startsWith('BCTC hợp nhất'));
const visual=proof.entries.find(e=>e.ticker==='GEG'&&e.period==='2026-Q3');
assert.equal(Object.keys(visual.exact_vnd).length,33);
assert.ok(Object.values(visual.additional_checks_vnd).every(v=>v===0));
mode.value='ytd';
for(const [k,v] of Object.entries(visual.exact_vnd)){
 assert.equal(Math.round(geg[k]*1e6),v);
}
for(const [k,v] of [['operating_cash_flow',1156568657472],['investing_cash_flow',-1374338221742],['financing_cash_flow',238886926705],['cash_beginning',74942444345],['cash_ending',96057123821],['net_cash_change',21117362435],['foreign_exchange_effect',-2682959]]){
 assert.equal(Math.round(ctx.calc(geg,k,rows.GEG,'GEG')*1e6),v,k);
}
const altered=structuredClone(geg);altered.source_validation.geg_q3_b03_visual_recovery.values_vnd.cf_borrowing_proceeds_ytd++;
assert.equal(ctx.calc(altered,'signed_ytd_detail_borrowings',rows.GEG,'GEG'),null);
console.log('PASS GEG/IDC 145 exact signed YTD cells (133 new detail display cells), 24 group checks, 145 quarter gates, 33 recovered GEG Q3 fields and scope guards');


const parent=rows.GEG.find(r=>r.period==='2026-Q3'&&r.source_validation?.company_parent_or_consolidated==='parent');
const pp=parent.source_validation.geg_q3_parent_b03_visual_recovery;
assert.equal(Object.keys(pp.exact_vnd).length,31);
assert.equal(Math.round(parent.interest_expense*1e6),35564312569);
assert.ok(Object.values(pp.checks_vnd).every(x=>x===0));
for(const [k,v] of Object.entries(pp.exact_vnd)) assert.equal(Math.round(parent[k]*1e6),v,k);
let pc=0;
for(const g of Object.values(pp.groups)){
 assert.equal(Object.values(g.fields).reduce((s,f)=>s+f.vnd,0),g.total_vnd);
 for(const [concept,f] of Object.entries(g.fields)){
  mode.value='ytd';
  const value=ctx.calc(parent,'signed_ytd_detail_'+concept,rows.GEG,'GEG');
  assert.notEqual(value,null,concept);
  assert.equal(Math.round(value*1e6),f.vnd,concept);
  mode.value='quarter';
  assert.equal(ctx.calc(parent,'signed_ytd_detail_'+concept,rows.GEG,'GEG'),null);pc++;
 }
}
assert.equal(pc,24);
mode.value='ytd';
for(const [k,v] of [['operating_cash_flow',217593679877],['investing_cash_flow',41628463504],['financing_cash_flow',-244608566692],['cash_beginning',9335191789],['cash_ending',23939007782],['net_cash_change',14613576689],['foreign_exchange_effect',-9760696]]){
 assert.equal(Math.round(ctx.calc(parent,k,rows.GEG,'GEG')*1e6),v,k);
}
for(const mutate of [
 r=>r.report_type='BCTC hợp nhất',
 r=>r.source_validation.company_parent_or_consolidated='consolidated',
 r=>r.source_validation.scope_validation_required=true,
 r=>r.source_validation.geg_q3_parent_b03_visual_recovery.scope='consolidated',
 r=>r.source_validation.geg_q3_parent_b03_visual_recovery.source.visual_verified=false,
 r=>r.source_validation.geg_q3_parent_b03_visual_recovery.source.pdf_pages_1_based=[9,10],
 r=>r.cf_borrowing_proceeds_ytd+=0.000001,
 r=>r.financial_line_items_rejected_fields=['cf_borrowing_proceeds_ytd'],
 r=>r.source_validation.geg_q3_parent_b03_visual_recovery.exact_vnd.cf_borrowing_proceeds_ytd++
]){
 const bad=structuredClone(parent);mutate(bad);
 assert.equal(ctx.calc(bad,'signed_ytd_detail_borrowings',rows.GEG,'GEG'),null);
}
assert.equal(ctx.calc(parent,'signed_ytd_detail_borrowings',rows.GEG,'IDC'),null);
assert.equal(ctx.calc(geg,'signed_ytd_detail_equity_divestment',rows.GEG,'GEG'),null);
mode.value='quarter';
for(const [k,v] of [['operating_cash_flow',140337505286],['investing_cash_flow',-8242632242],['financing_cash_flow',-118432707785]]){
 assert.equal(Math.round(parent[k]*1e6),v,k);
}
console.log('PASS GEG parent: 31 exact YTD fields, 24 detail cells with quarter isolation, 10 scope/source tamper guards and 3 unchanged quarter totals');

const gegH1=rows.GEG.find(x=>x.period==='2026-Q2'&&x.report_type.startsWith('BCTC hợp nhất'));
const main={"operating_cash_flow":"20","investing_cash_flow":"30","financing_cash_flow":"40","net_cash_change":"50","cash_beginning":"60","foreign_exchange_effect":"61","cash_ending":"70","capital_expenditure":"21","dividends_paid":"36"};
mode.value='ytd';for(const [k,code] of Object.entries(main))assert.equal(Math.round(ctx.calc(gegH1,k,rows.GEG,'GEG')*1e6),reviewed.values_by_code_vnd[code]);
for(const [k,code] of Object.entries(reviewedConcepts))assert.equal(Math.round(ctx.calc(gegH1,'signed_ytd_detail_'+k,rows.GEG,'GEG')*1e6),reviewed.values_by_code_vnd[code]);
assert.equal(Object.keys(reviewed.values_by_code_vnd).length,33);assert.deepEqual(reviewed.checks_vnd,[1,-1,0,0,0,0]);assert.equal(Math.round(gegH1.operating_cash_flow_ytd*1e6),722160976132);
mode.value='quarter';for(const k of ['operating_cash_flow','investing_cash_flow','financing_cash_flow'])assert.equal(ctx.calc(gegH1,k,rows.GEG,'GEG'),null);
console.log('PASS R16 GEG 33 reviewed H1 source codes, 1 VND printed residuals retained; raw and quarter gates intact');
