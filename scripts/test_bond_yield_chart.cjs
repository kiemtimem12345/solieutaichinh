const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('assets/app.js','utf8'),html=fs.readFileSync('index.html','utf8');
const snap=JSON.parse(fs.readFileSync('data/category-data.json','utf8'));
const code=app.split('// BEGIN bond yield history')[1].split('// END bond yield history')[0].replace(/^.*?\n/,'');
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const validDataDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const verifiedSeriesPoints=(item,t)=>item.observations.filter(p=>validDataDay(p.date)&&p.date<=t);
const c={validDataDay,verifiedSeriesPoints,localDataDay:()=>today};
const {groupBondYieldHistory,bondYieldDatasets}=vm.runInNewContext(code+'\n({groupBondYieldHistory,bondYieldDatasets});',c);
const groups=groupBondYieldHistory(snap,today);
assert.equal(groups.legacy_wgb.rows.length>=4,true);
assert.deepEqual(Array.from(groups.legacy_wgb.available),[12,24,120,240]);
for(const [m,v,date] of [[12,3.683,'2026-11-16'],[24,3.784,'2026-11-16'],[120,4.573,'2026-11-16'],[240,4.806,'2026-11-13']]){
  assert.ok(groups.legacy_wgb.rows.some(r=>r.months===m&&r.value===v&&r.date===date));
}
const x={source_id:'hnx',method:'hnx_annual_spot_daily',date:'2025-01-03',tenor_months:3,yield_pct:2,unit:'percent_per_year',source_url:'https://hnx.vn/test',reuse_status:'approved',permission_reference:'synthetic'};
const data=[x,{...x,date:'2025-01-25'},{...x,date:'2024-12-31'},{...x,date:'2099-01-01'},{...x,tenor_months:360},{...x,tenor_months:12,reuse_status:'pending'},{...x,tenor_months:24,method:'auction'}, {...x,tenor_months:6},{...x,tenor_months:6,yield_pct:7}];
const fixture=groupBondYieldHistory({data:[],bond_yield_history:data},today);
assert.equal(fixture.hnx_annual_spot_daily.rows.length,2);
assert.equal(fixture.hnx_annual_spot_daily.conflicts,1);
assert.equal(fixture.vbma_outright_weekly.rows.length,0);
const datasets=bondYieldDatasets(fixture.hnx_annual_spot_daily);
assert.equal(datasets.length,1);assert.equal(datasets[0].label,'3 tháng');
assert.equal(datasets[0].data[1].y,null);assert.equal(datasets[0].spanGaps,false);
assert.equal(datasets[0].data[2].y,2);
for(const id of ['bondCombinedPanel','bondCombinedChart','bondYieldMethod','bondCombinedNote','bondCombinedTable'])assert.ok(html.includes('id="'+id+'"'));
assert.ok(html.includes('Lãi suất trúng thầu trái phiếu Chính phủ'));
assert.ok(app.includes('renderCombinedBondYields(snapshot)'));
console.log('PASS: combined legacy observations, method isolation, tenor coverage, conflicts, no fabricated gap, date range and existing auction separation');
const v={...x,source_id:'vira',method:'vira_secondary_weekly',tenor_months:120,source_url:'https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/test.html'};
const w=groupBondYieldHistory({data:[],bond_yield_history:[v,{...v,date:'2025-01-24',yield_pct:3},{...v,tenor_months:240,reuse_status:'pending'},{...v,source_id:'vbma',tenor_months:60}]},today);
assert.equal(w.vira_secondary_weekly.rows.length,2);
assert.equal(w.vbma_outright_weekly.rows.length,0);
assert.equal(w.hnx_annual_spot_daily.rows.length,0);
assert.ok(w.vira_secondary_weekly.missing.includes(240));
assert.equal(bondYieldDatasets(w.vira_secondary_weekly)[0].data[1].y,null);
assert.equal(bondYieldDatasets(w.vira_secondary_weekly)[0].data[2].y,3);
console.log('PASS: VIRA method isolation, permission, missing 20Y and explicit gap');


const display=JSON.parse(fs.readFileSync('config/bond-yield-sources.json','utf8'));
const embed=display.display_only.dulieukinhte;
const bounded=display.sources.dulieukinhte;
assert.equal(bounded.approved,true);
assert.equal(bounded.automated_access_approved,false);
assert.ok(bounded.permitted_dates.length>=32);
const reviewedDays=[...bounded.permitted_dates].sort(), reviewedCount=reviewedDays.length*bounded.tenor_months.length;
assert.ok(Object.entries(display.sources).filter(([key])=>key!=='dulieukinhte').every(([,s])=>s.approved===false));
assert.deepEqual(bounded.tenor_months,[3,6,9,12,24,36,60,84,120,180,240]);
const native=groups.dulieukinhte_secondary_daily;
assert.equal(native.rows.length,reviewedCount);assert.equal(native.rows[0].date,reviewedDays[0]);assert.equal(native.rows.at(-1).date,reviewedDays.at(-1));
assert.deepEqual(Array.from(native.available),bounded.tenor_months);
assert.equal(native.conflicts,0);assert.equal(bondYieldDatasets(native).length,11);
assert.deepEqual(Array.from(bondYieldDatasets(native,m=>[24,60,120].includes(m)),d=>d.label),['2 năm','5 năm','10 năm']);
assert.equal(bondYieldDatasets(native,()=>false).length,0);
assert.equal(native.rows.length,reviewedCount); // filtering is presentation-only
for(const id of ['bondYieldTenorPicker','hnxSecondaryTenorPicker','hnxDailyRangeTenorPicker','kbnnAuctionTenorPicker']){
  assert.equal(html.split('id="'+id+'"').length,2);
  assert.ok(app.includes("$('"+'#'+id+"')"));
}

assert.ok(bondYieldDatasets(native).every(s=>s.data.filter(p=>p.y!==null).length===reviewedDays.length&&s.spanGaps===false));
assert.equal(native.rows.find(r=>r.date==='2026-12-18'&&r.months===120).value,4.49);
assert.equal(groups.hnx_annual_spot_daily.rows.length,0);
assert.ok(!html.includes('id="bondProviderFrame"')&&html.includes('href="'+embed.source_url+'"')&&html.includes('href="'+embed.embed_url.replaceAll('&','&amp;')+'"'));
assert.ok(html.includes('id="bondYieldRange"')&&html.includes('Simplize (5 năm)')&&html.includes('id="bondTableDetails"'));
assert.equal(native.rows.find(r=>r.date==='2026-12-21'&&r.months===120).value,4.48);
assert.equal(native.rows.find(r=>r.date==='2026-12-22'&&r.months===120).value,4.52);
console.log(`PASS: ${reviewedCount} observed points/${reviewedDays.length} sessions/11 tenors, separate source, no iframe, source fallback and bounded-only approval`);
