const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('assets/app.js','utf8');
const rows=JSON.parse(fs.readFileSync('data/market-prices.json','utf8')).data;
assert.ok(rows.every(r=>['domestic','global'].includes(r.scope)&&r.isRealtime===false));
assert.equal(rows.filter(r=>String(r.id).startsWith('moit-')&&r.scope==='domestic').length,4);
assert.ok(rows.filter(r=>String(r.id).startsWith('eia-')).every(r=>r.scope==='global'));
assert.ok(rows.filter(r=>[33392,33408].includes(r.id)).every(r=>r.scope==='domestic'));
assert.ok(html.indexOf('commodity-domestic-column')<html.indexOf('domesticCommodityFrame'));
assert.ok(html.indexOf('commodity-global-column')<html.indexOf('globalOnlineQuotes'));
assert.ok(html.includes('forexOnlineQuotes'));
assert.ok(js.includes("item.scope==='domestic'"));
assert.ok(js.includes("Đã tải mã nhúng · xem dữ liệu và độ trễ"));
assert.ok(js.includes("Giá cuối kỳ lịch sử, không realtime"));
assert.ok(js.includes("item.value !== null"));
console.log('Market scope and freshness controls PASS');

assert.ok(js.includes("$$('#mainNav a').forEach"),'navigation uses a collection');
assert.ok(!js.includes("\n    $('#mainNav a').forEach"),'single-element selector cannot be iterated');

for(const id of ['commoditySearch','commodityGroup','commodityList','commodityDetail','commodityChart','commodityValueLabel','commoditySource','commodityTimestamp','chartEmpty']){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed');
 assert.ok(!js.includes("'#"+id+"'"),id+' no obsolete selector');
}
assert.ok(!html.includes('commodity-history-title'));
for(const id of ['globalOnlineQuotes','domesticCommodityFrame','domesticCommodityHistory','goldDataContent','forexOnlineQuotes','stockActualChartGrid'])assert.ok(html.includes('id="'+id+'"'),id+' retained');
assert.ok(!js.includes('function renderCommodities('));
assert.ok(js.includes('renderDomesticCommodityHistory();'));
assert.ok(js.includes('updateBrentHighlight();'));

// The obsolete daily movers banner was removed at user request; retain underlying snapshot.
for(const id of ['bien-dong-manh','category-title-bien-dong-manh','trendingCommodityCards','trendingCommodityStatus'])assert.ok(!html.includes('id="'+id+'"'),id+' removed');
assert.ok(!html.includes('href="#bien-dong-manh"'));
assert.ok(!js.includes('loadTrendingCommodities'));
assert.ok(!js.includes("fetchDataFile('trending-commodities.json')"));
assert.ok(fs.existsSync('data/trending-commodities.json'),'historical snapshot retained');
assert.ok(html.includes('id="globalOnlineQuotes"')&&html.includes('id="domesticCommodityFrame"'));
