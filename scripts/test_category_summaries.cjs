const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('assets/app.js','utf8');
const raw=app.split('// BEGIN verified cross-category summaries')[1].split('// END verified cross-category summaries')[0];
const sandbox={};vm.runInNewContext(raw+';Object.assign(this,{verifiedSeriesPoints,seriesMetric,samePeriodTrade,usdMetric,periodText})',sandbox);
const {verifiedSeriesPoints,seriesMetric,samePeriodTrade,usdMetric,periodText}=sandbox;
const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const data=JSON.parse(fs.readFileSync('data/category-data.json','utf8')).data;
const fx=JSON.parse(fs.readFileSync('data/currency-rates.json','utf8'));
const fin=JSON.parse(fs.readFileSync('data/financial-rates.json','utf8'));
const row=k=>data.find(r=>r.category===k);
for(const [key,date] of [['gdp','2026-09-30'],['gdp-real-yoy','2026-09-30'],['cpi','2026-11-01'],['retail','2026-11-01'],['iip-yoy','2026-11-01'],['bop-current-account','2026-09-30'],['bop-overall','2026-09-30']]){
 const metric=seriesMetric(row(key),'quarter',day);assert.ok(metric,key);assert.ok(metric.date>=date,key);
}
const trade=samePeriodTrade(row('exports'),row('imports'),day);
assert.ok(trade);assert.ok(Math.abs(trade.value-(trade.exports+trade.imports))<1e-9);assert.ok(Math.abs(trade.balance-(trade.exports-trade.imports))<1e-9);
const bad={...row('imports'),observations:[{date:'2026-11-01',value:5,source:'other',url:'https://example.org'}]};
assert.equal(samePeriodTrade(row('exports'),bad,day),null);
assert.ok(seriesMetric(fin.data.find(x=>x.id===1),'day',day));assert.ok(usdMetric(fx,day));assert.ok(usdMetric(fx,day,false));
const checks=verifiedSeriesPoints({observations:[{date:'2026-12-01',value:0},{date:'2026-12-02',value:null},{date:'2026-12-02',value:''},{date:'2026-12-03',value:12},{date:'2026-12-03',value:13},{date:'2026-12-04',value:1,published_at:'2026-12-20'},{date:'2026-12-20',value:2},{date:'2026-02-31',value:4}]},'2026-12-19');
assert.equal(checks.length,1);assert.equal(checks[0].value,0);assert.equal(periodText('2026-09-30','quarter'),'Q3/2026');
console.log('PASS summary dates, units, source compatibility, zero, conflicts and missing values');
