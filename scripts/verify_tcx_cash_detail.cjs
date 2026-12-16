const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const a=read('reports/source-audits/TCX-2026-B03-detail-R14.json');
const h=read(a.source_ledgers[0]),n=read(a.source_ledgers[1]),o=read(a.source_ledgers[2]);
const rows=read('data/financials-TCX.json').items;
const keys=['asset_disposal_proceeds','investment_disbursements','investment_recoveries','share_issue_proceeds','new_borrowings','borrowing_repayments'];
assert.equal(a.approved_field_count,33);
assert.equal(a.checks.length,3);
assert.equal(o.all_listed_pages_visual_reviewed,true);
for(const r of o.cumulative)assert.equal(r.option+r.esop,r.code71);
for(const [i,p] of o.cumulative.entries())if(i){
 const prev=o.cumulative[i-1];
 assert.equal(p.code71-prev.code71,p.option-prev.option+p.esop-prev.esop);
}
assert.equal(o.quarter_deltas.q3_code71_vnd,-4397443607);
assert.equal(n.derived_q3_cash.asset_disposal_proceeds,-344930919);
const source={ '2026-Q1':[h.q1_cash,h.q1_cash],
 '2026-Q2':[h.q2_cash_arithmetic,n.reviewed_h1_b03],
 '2026-Q3':[n.derived_q3_cash,n.nine_month_b03]};
const js=fs.readFileSync('assets/app.js','utf8'),start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
assert.ok(start>=0&&end>start);
const mode={value:'quarter'},ctx=vm.createContext({cashflowBasisSelect:mode,validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:x=>x?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;',ctx);
let count=0, withheld=0;
for(const row of rows){
 for(const basis of ['quarter','ytd']){
  mode.value=basis;
  for(const k of keys){
   const field=k+(basis==='ytd'?'_ytd':'');
   const actual=ctx.calc(row,'tcx_detail_'+k,rows,'TCX');
   if(row.period.startsWith('2026-')){
    const entry=a.checks.find(x=>x.period===row.period).verified_fields_vnd;
    if(entry[field]===null){
     assert.equal(row[field],null);assert.equal(actual,null);withheld++;continue;
    }
    const exact=source[row.period][basis==='ytd'?1:0][k];
    assert.equal(entry[field],exact);
    assert.equal(Math.round(actual*1e6),exact,field);count++;
   }else{
    assert.equal(actual,row[field],row.period+' '+field);
   }
  }
 }
}
assert.equal(count,33);assert.equal(withheld,3);
const q3=rows.find(x=>x.period==='2026-Q3');
mode.value='quarter';
assert.equal(ctx.calc(q3,'tcx_detail_new_borrowings',rows,'HCM'),null);
for(const modify of [r=>r.source_validation.source_scope='consolidated',
 r=>r.source_validation.source_scope_verified=false,
 r=>r.new_borrowings+=1,
 r=>r.source_validation.tcx_cash_detail_evidence.unit='million VND',
 r=>r.financial_line_items_rejected_fields.push('new_borrowings')]){
 const r=structuredClone(q3);modify(r);assert.equal(ctx.calc(r,'tcx_detail_new_borrowings',rows,'TCX'),null);
}
const bad=structuredClone(q3);bad.share_issue_proceeds=-4397.443607;bad.financial_line_items_rejected_fields=[];bad.financial_line_items_manually_verified_fields.push('share_issue_proceeds');assert.equal(ctx.calc(bad,'tcx_detail_share_issue_proceeds',rows,'TCX'),null);
console.log('PASS TCX 33 exact detail fields, 3 withheld quarterly fields, code71 option arithmetic, historical detail and scope guards');
