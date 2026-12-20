const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('assets/app.js','utf8'),html=fs.readFileSync('index.html','utf8');
const snap=JSON.parse(fs.readFileSync('data/category-data.json','utf8'));
const code=app.split('// BEGIN bond yield history')[1].split('// END bond yield history')[0].replace(/^.*?\n/,'');
const today='2026-12-20';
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
