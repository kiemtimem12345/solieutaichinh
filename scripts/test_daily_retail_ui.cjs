const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('assets/app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const snapshot=JSON.parse(fs.readFileSync('data/market-prices.json','utf8'));
const code=app.slice(app.indexOf('  function renderDailyRetailMarket(){'),app.indexOf('  async function loadMarketSnapshot()'));
const host={hidden:false,dataset:{mode:'gold'},innerHTML:''};
const box={state:{commodities:snapshot.data},retailQuotes:snapshot.retailQuotes,$:()=>host,
  escapeHtml:v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),
  fmt:(v,d)=>Number(v).toLocaleString('vi-VN',{maximumFractionDigits:d}),dateFmt:v=>v};
vm.createContext(box);
vm.runInContext(code+'\nrenderDailyRetailMarket()',box);
for(const str of ['Giá vàng trong nước','Giá vàng quốc tế','Mua vào','Bán ra','PNJ','DOJI','Bảo Tín Minh Châu','XAU/USD'])assert.ok(host.innerHTML.includes(str),str);
assert.ok(!host.innerHTML.includes('Saigon Petro'));
host.dataset.mode='lpg';vm.runInContext('renderDailyRetailMarket()',box);
for(const str of ['LPG','Petrolimex','Saigon Petro','Pacific Petro','PV GAS','Tháng 12/2026','12 kg','48 kg'])assert.ok(host.innerHTML.includes(str),str);
assert.ok(!host.innerHTML.includes('Bảo Tín Minh Châu'));
host.dataset.mode='lng';vm.runInContext('renderDailyRetailMarket()',box);
assert.ok(host.innerHTML.includes('LNG Nhật Bản'));
assert.ok(!host.innerHTML.includes('Saigon Petro'));
for(const str of ['data-domestic-category="gold"','id="dailyRetailMarket"','id="stockProfileChange"','id="stockProfileIntraday"'])assert.ok(html.includes(str),str);
console.log('PASS gold domestic/global, LPG, LNG tab separation and stock display hooks');
