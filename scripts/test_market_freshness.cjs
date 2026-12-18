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
assert.ok(js.includes("item.scope === 'global'"));
assert.ok(js.includes("Đã tải mã nhúng · xem dữ liệu và độ trễ"));
assert.ok(js.includes("Giá cuối kỳ lịch sử, không realtime"));
assert.ok(js.includes("p.value !== null"));
console.log('Market scope and freshness controls PASS');

assert.ok(js.includes("$$('#mainNav a').forEach"),'navigation uses a collection');
assert.ok(js.includes("$$('[data-commodity-id]', list).forEach"),'commodity buttons use a collection');
assert.ok(!js.includes("\n    $('#mainNav a').forEach"),'single-element selector cannot be iterated');

assert.ok(js.includes("const metrics = $$('.metric strong', detail);"),'commodity detail uses metric collection');
