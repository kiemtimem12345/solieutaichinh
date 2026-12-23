const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('assets/app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const snapshot=JSON.parse(fs.readFileSync('data/market-prices.json','utf8'));
const code=app.slice(app.indexOf('  function goldDayOffset('),app.indexOf('  async function loadMarketSnapshot()'));
const host={hidden:false,dataset:{mode:'gold'},innerHTML:'',querySelector:()=>null};
const fixed=Date.parse('2026-12-23T17:59:00+07:00'); class FixtureDate extends Date{constructor(...args){super(...(args.length?args:[fixed]));}static now(){return fixed;}}
const box={Date:FixtureDate,state:{commodities:snapshot.data},retailQuotes:snapshot.retailQuotes.filter(r=>r.date<='2026-12-23'),goldDailyHistory:snapshot.goldDailyHistory,$:()=>host,
  escapeHtml:v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),
  fmt:(v,d)=>Number(v).toLocaleString('vi-VN',{maximumFractionDigits:d}),dateFmt:v=>v};
vm.createContext(box);
vm.runInContext(code+'\nrenderDailyRetailMarket()',box);
for(const str of ['Giá vàng trong nước','Giá vàng quốc tế','Mua vào','Bán ra','PNJ','DOJI','Bảo Tín Minh Châu','XAU/USD'])assert.ok(host.innerHTML.includes(str),str);
assert.ok(!host.innerHTML.includes('Saigon Petro'));
for(const marker of ['Giá vàng SJC – 30 ngày gần nhất','goldSjc30DayChart','goldWorldLiveChart','Tăng/giảm so với hôm qua','https://webgia.com/gia-vang/the-gioi/','Nguồn chuẩn SJC'])assert.ok(host.innerHTML.includes(marker),marker);
const table=host.innerHTML.split('id="goldDomesticPrices"')[1].split('</table>')[0];
assert.ok(!table.includes('<th scope="col">Nguồn</th>'));
assert.equal((table.match(/gold-day-change/g)||[]).length,8);
assert.equal((table.match(/gold-flat/g)||[]).length,16);
const checks=vm.runInContext(`(()=>{
 const p=goldBenchmarkWindow(goldDailyHistory,'2026-12-23');
 const r=retailQuotes.find(x=>x.id==='gold-doji-bar'&&x.date==='2026-12-23');
 const c=goldPriceComparison({...r,buy:r.buy+500000,sell:r.sell-100000},goldDailyHistory,retailQuotes);
 return {length:p.length,first:p[0].date,last:p.at(-1).date,points:p.filter(x=>x.row).length,held:p.filter(x=>x.row?.kind==='archive_held').length,buy:c.buy,sell:c.sell,missing:goldPriceComparison({...r,date:'2026-12-24'},[],[])===null,drift:goldPriceComparison({...r,region:'other'},goldDailyHistory,retailQuotes)===null};
})()`,box);
assert.deepEqual(JSON.parse(JSON.stringify(checks)),{length:30,first:'2026-11-24',last:'2026-12-23',points:30,held:10,buy:500000,sell:-100000,missing:true,drift:true});
assert.ok(app.includes("symbol:'FX_IDC:XAUUSD'")&&app.includes('embed-widget-advanced-chart.js'));
host.dataset.mode='lpg';vm.runInContext('renderDailyRetailMarket()',box);
for(const str of ['LPG','Petrolimex','Saigon Petro','Pacific Petro','PV GAS','Tháng 12/2026','12 kg','48 kg'])assert.ok(host.innerHTML.includes(str),str);
assert.ok(!host.innerHTML.includes('Bảo Tín Minh Châu'));
host.dataset.mode='lng';vm.runInContext('renderDailyRetailMarket()',box);
assert.ok(host.innerHTML.includes('LNG Nhật Bản'));
assert.ok(!host.innerHTML.includes('Saigon Petro'));
for(const str of ['data-domestic-category="gold"','id="dailyRetailMarket"','id="stockProfileChange"','id="stockProfileIntraday"'])assert.ok(html.includes(str),str);
console.log('PASS gold domestic/global, LPG, LNG tab separation and stock display hooks');
