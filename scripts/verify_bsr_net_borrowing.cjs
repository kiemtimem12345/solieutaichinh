const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const a=read('reports/source-audits/BSR-2026Q3-note14-net-borrowing.json');
const h=read('reports/source-audits/BSR-2026Q3-visual-vnd-pending-H1.json');
for(const [,opening,increase,decrease,closing] of a.bank_rows)assert.equal(opening+increase-decrease,closing);
const totals=[1,2,3,4].map(i=>a.bank_rows.reduce((s,r)=>s+r[i],0));
assert.deepEqual(totals,[10504160808529,130317770349451,127296924311681,13525006846299]);
assert.equal(totals[0]+totals[1]-totals[2],totals[3]);
assert.equal(totals[1]-totals[2],h.q3_exact_vnd.new_borrowings_ytd);
assert.equal(a.reviewed_H1_B03_gross_vnd.receipts,h.h1_reviewed_exact_vnd.gross_borrowings_note);
assert.equal(a.reviewed_H1_B03_gross_vnd.repayment_positive_magnitude,-h.h1_reviewed_exact_vnd.gross_repayments_note);
assert.equal(a.net_ytd_vnd-a.reviewed_H1_B03_gross_vnd.net,a.net_quarter_vnd);
assert.equal(a.net_quarter_vnd+a.quarter_dividends_paid_vnd,a.quarter_cff_vnd);
const rows=read('data/financials-BSR.json').items;
const js=fs.readFileSync('assets/app.js','utf8');
const start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
assert.ok(start>=0&&end>start);
const mode={value:'quarter'};
const ctx=vm.createContext({cashflowBasisSelect:mode,validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:item=>item?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:999999})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;',ctx);
const field='net_borrowing_proceeds_reported';
for(const [p,q,y] of [['2026-Q1',2893539191471,2893539191471],['2026-Q2',-631403482820,2262135708651],['2026-Q3',758706846299,3020846037770]]){
 const row=rows.find(x=>x.period===p);
 for(const [basis,expected] of [['quarter',q],['ytd',y]]){
  mode.value=basis;
  assert.equal(Math.round(ctx.calc(row,field,rows,'BSR')*1e6),expected,p+' '+basis);
  for(const k of ['new_borrowings','borrowing_repayments'])assert.equal(ctx.calc(row,k,rows,'BSR'),null,p+' '+k);
 }
}
const q3=rows.find(x=>x.period==='2026-Q3');
assert.equal(ctx.calc(q3,field,rows,'NLG'),null);
const bad=structuredClone(q3);bad.source_validation.source_scope='parent_company';assert.equal(ctx.calc(bad,field,rows,'BSR'),null);
const reject=structuredClone(q3);reject.financial_line_items_rejected_fields.push(field+'_ytd');assert.equal(ctx.calc(reject,field,rows,'BSR'),null);
console.log('PASS BSR five-bank note14, net borrowing and gross quarantine across three quarters, both bases and scope guards');
