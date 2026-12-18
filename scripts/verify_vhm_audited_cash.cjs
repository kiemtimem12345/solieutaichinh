const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const data=read('data/financials-VHM.json');
const ledger=read('reports/source-audits/VHM-2025Q4-audited-B03-two-signed-sources.json');
const q3=data.items.find(x=>x.period==='2025-Q3'),q4=data.items.find(x=>x.period==='2025-Q4');
const view=q4.source_validation.audited_cashflow_presentation;
assert.equal(view.status,'source_verified_audited_derived_presentation');
assert.deepEqual(view.annual_million_vnd,ledger.annual_million_vnd);
assert.deepEqual(view.quarter_million_vnd,ledger.quarter_display_million_vnd);
const a=view.annual_million_vnd,q=ledger.quarter_arithmetic_million_vnd;
const cfi=['capital_expenditure','asset_disposal_proceeds','investment_disbursements','investment_recoveries','equity_investment_disbursements','equity_investment_recoveries','investment_income_received'];
const cff=['share_issue_proceeds','new_borrowings','borrowing_repayments','dividends_paid'];
const sections=['operating_cash_flow','investing_cash_flow','financing_cash_flow'];
const sum=(o,keys)=>keys.reduce((s,k)=>s+o[k],0);
assert.deepEqual([a.operating_cash_flow,a.investing_cash_flow,a.financing_cash_flow,a.cash_ending],[41189141,-78087978,58080605,49961891]);
assert.deepEqual([q.operating_cash_flow,q.investing_cash_flow,q.financing_cash_flow,q.asset_disposal_proceeds,q.cash_ending],[-1719228,4716440,-1802935,2157280,49961891]);
for(const o of [a,q]) {
 assert.equal(sum(o,cfi),o.investing_cash_flow);
 assert.equal(sum(o,cff),o.financing_cash_flow);
 assert.equal(sum(o,sections),o.net_cash_change);
 assert.equal(o.cash_beginning+o.net_cash_change,o.cash_ending);
}
for(const k of [...sections,...cfi,...cff,'net_cash_change'])assert.equal(q[k],a[k]-q3[k+'_ytd'],k);
assert.equal(q.cash_beginning,q3.cash_ending);
assert.equal(a.cash_beginning,q3.cash_beginning_reported_ytd);
assert.equal(q.share_issue_proceeds,-3899);
assert.deepEqual(view.withheld_quarter_fields,cff);
assert.equal(q4.cash_ending,49948510);
assert.equal(q4.asset_disposal_proceeds,null);
assert.deepEqual([q4.operating_cash_flow,q4.investing_cash_flow,q4.financing_cash_flow],[-2234088,37435,3377549]);
assert.equal(view.original_cash_close_delta_million_vnd,13381);
const js=fs.readFileSync('assets/app.js','utf8'),start=js.indexOf('const plxAuditedCashPresentation = '),end=js.indexOf('const displayPeriod = ',start);
assert.ok(start>=0&&end>start);
const ctx=vm.createContext({cashflowBasisSelect:{value:'quarter'},validNumber:v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)),hasUnverifiedReportScope:item=>item?.source_validation?.scope_validation_required===true,resolveStatementValue:()=>({value:null})});
vm.runInContext(js.slice(start,end)+';globalThis.calc=cashflowValue;globalThis.view=vhmAuditedCashPresentation;',ctx);
const rows=data.items;
for(const [k,v] of Object.entries(view.quarter_million_vnd))assert.equal(ctx.calc(q4,k,rows,'VHM'),v,k);
for(const k of cff)assert.equal(ctx.calc(q4,k,rows,'VHM'),null,k);
const bad=structuredClone(q4);bad.source_validation.source_scope='parent';assert.equal(ctx.view(bad,'VHM'),null);
const wrong=structuredClone(q4);wrong.source_validation.audited_cashflow_presentation.unit='VND';assert.equal(ctx.view(wrong,'VHM'),null);
const unverified=structuredClone(q4);unverified.source_validation.scope_validation_required=true;assert.equal(ctx.view(unverified,'VHM'),null);
assert.equal(ctx.view(q4,'PLX'),null);assert.equal(ctx.view(q3,'VHM'),null);
ctx.cashflowBasisSelect.value='ytd';for(const [k,v] of Object.entries(a))assert.equal(ctx.calc(q4,k,rows,'VHM'),v,k);
console.log('PASS VHM audited B03 exact published-million identities, immutable original, source scope and withheld gross fields');

/* Exercise the actual quarter renderer against every open queue item.
   A permissive fallback makes bypasses observable, not hidden by the stub. */
const common=['operating_cash_flow','investing_cash_flow','financing_cash_flow','net_cash_change','cash_beginning','capital_expenditure','dividends_paid','foreign_exchange_effect'];
const cases=[
 ['TCX','2026-Q3','standalone',['asset_disposal_proceeds','share_issue_proceeds']],
 ['HCM','2026-Q3','standalone',common.filter(k=>!['investing_cash_flow','financing_cash_flow'].includes(k))],
 ['BSR','2026-Q3','primary',['new_borrowings','borrowing_repayments']],
 ['NLG','2026-Q3','primary',['new_borrowings','borrowing_repayments']],
 ['NLG','2026-Q2','primary',['operating_cash_flow','net_cash_change']],
 ['VHM','2026-Q3','primary',['asset_disposal_proceeds']],
 ['VHM','2025-Q3','primary',['investment_disbursements','investment_recoveries','dividends_paid']],
 ['VHM','2025-Q4','primary',cff],
 ['VHM','2026-Q2','primary',['investment_disbursements']],
 ['KBC','2026-Q3','primary',['asset_disposal_proceeds','equity_investment_disbursements']],
 ['DPG','2026-Q2','primary',common],
 ['HHV','2026-Q2','primary',common.filter(k=>k!=='financing_cash_flow')],
 ['GEG','2026-Q2','primary',common],
 ['IDC','2026-Q2','primary',common],
 ['PLX','2026-Q3','parent',common]
];
let assertions=0;
ctx.resolveStatementValue=()=>({value:999999});
for(const [ticker,period,scope,blocked] of cases){
 const all=read('data/financials-'+ticker+'.json').items;
 const isParent=x=>x.source_validation?.source_scope==='parent_company'||/công ty mẹ/i.test(x.report_type||'');
 const relevant=all.filter(x=>scope==='parent'?isParent(x):!isParent(x));
 const row=relevant.find(x=>x.period===period);
 assert.ok(row,ticker+' '+period+' '+scope);
 ctx.cashflowBasisSelect.value='quarter';
 for(const k of blocked){assert.equal(ctx.calc(row,k,relevant,ticker),null,ticker+' '+period+' '+k);assertions++;}
 if(ticker==='HHV')assert.equal(Math.round(ctx.calc(row,'financing_cash_flow',relevant,ticker)*1e6),-304155088578);
 if(ticker==='HCM'){
  assert.equal(Math.round(ctx.calc(row,'investing_cash_flow',relevant,ticker)*1e6),-11488661688);
  assert.equal(Math.round(ctx.calc(row,'financing_cash_flow',relevant,ticker)*1e6),-4069644995473);
 }
 if(['GEG','IDC'].includes(ticker)){
  const previous=relevant.find(x=>x.period==='2026-Q1');
  assert.ok(Number.isFinite(row.operating_cash_flow_ytd)&&Number.isFinite(previous.operating_cash_flow_ytd));
  assert.notEqual(row.operating_cash_flow_ytd-previous.operating_cash_flow_ytd,0);
 }
 ctx.cashflowBasisSelect.value='ytd';
 if(!(ticker==='VHM'&&period==='2025-Q4')){
  for(const k of sections)if(Number.isFinite(row[k+'_ytd'])){
    // NLG H1 uses the reviewed source for display, retaining the original raw data.
    const expected = ticker==='NLG' && period==='2026-Q2'
      ? read('reports/source-audits/NLG-2026Q3-visual-vnd-reviewed-H1.json').h1_reviewed_exact_vnd[k]/1e6
      : ticker==='GEG' && period==='2026-Q2'
        ? read('reports/source-audits/GEG-2026H1-user-uploaded-reviewed-note37-current-cashflow-version.json').r16_reviewed_b03_exact.values_by_code_vnd[{"operating_cash_flow":"20","investing_cash_flow":"30","financing_cash_flow":"40","net_cash_change":"50","cash_beginning":"60","foreign_exchange_effect":"61","cash_ending":"70","capital_expenditure":"21","dividends_paid":"36"}[k]]/1e6
        : ticker==='HHV' && period==='2026-Q2' ? row.source_validation.reviewed_h1.values_vnd_except_eps[k+'_ytd']/1e6
        : row[k+'_ytd'];
    assert.equal(ctx.calc(row,k,relevant,ticker),expected,ticker+' '+period+' '+k+' YTD');
    assertions++;
  }
 }
}
ctx.cashflowBasisSelect.value='quarter';
const synthetic={period:'2026-Q3',cashflow_period_basis:'year_to_date',source_validation:{quarter_cashflow_blocked_fields:['operating_cash_flow']},operating_cash_flow_ytd:50};
assert.equal(ctx.calc(synthetic,'operating_cash_flow',[{period:'2026-Q2',cashflow_period_basis:'year_to_date',operating_cash_flow_ytd:20}],'TEST'),null);
ctx.cashflowBasisSelect.value='ytd';assert.equal(ctx.calc(synthetic,'operating_cash_flow',[],'TEST'),50);
console.log('PASS '+assertions+' actual renderer quarter/YTD checks across all 15 open exception rows');

const tt99=read('reports/source-audits/VHM-2025H1-note41-TT99-R14.json');
assert.equal(tt99.rows.length,10);
for(const [,before,adjustment,after] of tt99.rows)assert.equal(before+adjustment,after);
assert.equal(tt99.rows.slice(0,4).reduce((s,r)=>s+r[2],0),-2250213);
assert.equal(tt99.rows.slice(4,7).reduce((s,r)=>s+r[2],0),2267154);
assert.equal(-2250213+2267154,16941);
assert.equal(-709000+16941,-692059);
vm.runInContext('globalThis.detail=vhmVerifiedCashDetail;',ctx);
const detailKeys=['asset_disposal_proceeds','investment_disbursements','investment_recoveries','equity_investment_disbursements','equity_investment_recoveries','investment_income_received','share_issue_proceeds','new_borrowings','borrowing_repayments'];
const hold=new Set(['2025-Q3:investment_disbursements','2025-Q3:investment_recoveries','2025-Q4:share_issue_proceeds','2025-Q4:new_borrowings','2025-Q4:borrowing_repayments','2026-Q2:investment_disbursements','2026-Q3:asset_disposal_proceeds']);
let visible=0,withheld=0;
for(const row of data.items)for(const basis of ['quarter','ytd']){
 ctx.cashflowBasisSelect.value=basis;
 for(const field of detailKeys){
  const value=ctx.detail(row,'VHM',field);
  const expected=basis==='quarter'&&hold.has(row.period+':'+field)?null:row.period==='2025-Q4'?(basis==='ytd'?ledger.annual_million_vnd:ledger.quarter_display_million_vnd)[field]:row[field+(basis==='ytd'?'_ytd':'')];
  assert.equal(value,expected,row.period+' '+basis+' '+field);
  if(value===null)withheld++;else visible++;
 }
}
assert.equal(visible,119);assert.equal(withheld,7);
ctx.cashflowBasisSelect.value='quarter';
assert.equal(ctx.detail(q4,'PLX','asset_disposal_proceeds'),null);
const invalid=structuredClone(q4);invalid.source_validation.source_scope='parent_company';
assert.equal(ctx.detail(invalid,'VHM','asset_disposal_proceeds'),null);
const badSign=structuredClone(q3);badSign.investment_disbursements=9183911;badSign.financial_line_items_rejected_fields=[];badSign.financial_line_items_manually_verified_fields.push('investment_disbursements');
assert.equal(ctx.detail(badSign,'VHM','investment_disbursements'),null);
console.log('PASS VHM Note41 10 rows and exact bridge; 119 approved detail cells, 7 withheld, audit basis and scope/sign guards');

const hcmRowsR16=read('data/financials-HCM.json').items;
const hcmQ2R16=hcmRowsR16.find(x=>x.period==='2026-Q2');
const hcmH1R16=read('reports/source-audits/HCM-2026Q3-visual-exact-vnd-cash-vintage.json').h1_reviewed_exact_vnd;
const hcmMapR16={"operating_cash_flow":"cfo","investing_cash_flow":"cfi","financing_cash_flow":"cff","net_cash_change":"net","cash_beginning":"opening","cash_ending":"closing"};
ctx.cashflowBasisSelect.value='ytd';
for(const [k,c] of Object.entries(hcmMapR16))assert.equal(Math.round(ctx.calc(hcmQ2R16,k,hcmRowsR16,'HCM')*1e6),hcmH1R16[c],k);
assert.equal(hcmQ2R16.cash_beginning_reported_ytd,1208989);
for(const mutate of [x=>x.source_validation.source_scope='consolidated',x=>x.report_type='BCTC hợp nhất',x=>x.source_validation.r16_reviewed_h1_b03.values_vnd.cash_ending++,x=>x.source_validation.r16_reviewed_h1_b03.source_pdf_sha256='invalid']){const bad=structuredClone(hcmQ2R16);mutate(bad);assert.equal(ctx.calc(bad,'operating_cash_flow',hcmRowsR16,'HCM'),null);}
ctx.cashflowBasisSelect.value='quarter';for(const k of ["operating_cash_flow","net_cash_change","cash_beginning","cash_opening_basis_adjustment"])assert.equal(ctx.calc(hcmQ2R16,k,hcmRowsR16,'HCM'),null,k);
console.log('PASS R16 HCM exact reviewed H1 B03, raw preserved, mixed-basis Q2 CFO/net/opening withheld');

const plxRowsR16=read('data/financials-PLX.json').items;
const plxH1R16=plxRowsR16.find(x=>x.period==='2026-Q2'&&x.source_validation.source_scope==='consolidated');
const plxParentR16=plxRowsR16.find(x=>x.period==='2026-Q3'&&x.source_validation.scope==='parent_company');
ctx.cashflowBasisSelect.value='ytd';
for(const [k,n] of Object.entries({"operating_cash_flow":944543255439,"investing_cash_flow":5978833725139,"financing_cash_flow":-8177652997261,"net_cash_change":-1254276016683,"cash_beginning":7591431856806,"foreign_exchange_effect":8824959861,"cash_ending":6345980799984}))assert.equal(Math.round(ctx.calc(plxH1R16,k,plxRowsR16,'PLX')*1e6),n,k);
for(const [k,n] of Object.entries({"operating_cash_flow":-3435516597061,"investing_cash_flow":-2575747123895,"financing_cash_flow":5966101543718,"net_cash_change":42491837762,"dividends_paid":-1393990271569}))assert.equal(Math.round(ctx.calc(plxParentR16,k,[plxParentR16],'PLX')*1e6),n,k);
assert.equal(ctx.calc(plxParentR16,'cash_beginning',[plxParentR16],'PLX'),null);
assert.equal(ctx.calc(plxH1R16,'capital_expenditure',plxRowsR16,'PLX'),null);
const badPLX=structuredClone(plxParentR16);badPLX.source_validation.r16_as_printed_b03.values_vnd.financing_cash_flow=6053755558718;
assert.equal(ctx.calc(badPLX,'financing_cash_flow',[badPLX],'PLX'),null);
ctx.cashflowBasisSelect.value='quarter';
for(const k of ['operating_cash_flow','investing_cash_flow','financing_cash_flow','net_cash_change'])assert.equal(ctx.calc(plxParentR16,k,[plxParentR16],'PLX'),null,k);
assert.equal(Math.round(ctx.calc(plxH1R16,'operating_cash_flow',plxRowsR16,'PLX')*1e6),-8151521210218);
console.log('PASS PLX R16 reviewed H1 and printed parent 9M, original quarter unchanged');
