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
for(const id of ['globalOnlineQuotes','domesticCommodityFrame','domesticCommodityHistory','forexOnlineQuotes','stockActualChartGrid'])assert.ok(html.includes('id="'+id+'"'),id+' retained');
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

// Stacked full-width commodity sections with scoped theme and provider branding retained.
const css=fs.readFileSync('assets/styles.css','utf8');
assert.ok(html.indexOf('commodity-domestic-column')<html.indexOf('commodity-global-column'));
assert.ok(css.includes('#hang-hoa .commodity-market-split{width:100%;grid-template-columns:minmax(0,1fr)'));
assert.ok(css.includes('--commodity-header:#e8e5fb'));
assert.ok(css.includes('max-width:none;height:560px'));
assert.ok(html.includes('class="commodity-supplemental"'));
assert.ok(!js.includes('https://www.thitruonghanghoa.com/nhung/gia-ca-thi-truong-viet-nam'),'aggregate iframe removed');
assert.ok(js.includes("https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js"));

// Remove the old gold history panel only; retain gold data and provider quotes.
for(const id of ['gold-finance','goldDataContent','goldDataUpdated']){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed');
 assert.ok(!html.includes('href="#'+id+'"'),id+' no stale link');
 assert.ok(!js.includes("'#"+id+"'"),id+' no obsolete selector');
}
assert.ok(!html.includes('Vàng và tài chính liên quan'));
assert.ok(html.includes('Xem thêm giá xăng dầu điều hành và xuất nhập khẩu'));
const historicalCategories=JSON.parse(fs.readFileSync('data/category-data.json','utf8')).data;
for(const category of ['gold-doji-buy','gold-btmc-buy','gold-btmc-sell'])assert.ok(historicalCategories.some(row=>row.category===category),category+' retained');
assert.ok(js.includes('CMCMARKETS:GOLD'),'online gold retained');

// Six groups cover every source category exactly once; values rendered by provider embeds.
const categoryRegistry=vm.runInNewContext(js.split('// BEGIN domestic commodity category registry (provider-published embeds only)')[1].split('// END domestic commodity category registry')[0]+'\nDOMESTIC_COMMODITY_GROUPS');
assert.equal(categoryRegistry.map(g=>g.id).join(','),'agriculture,metals,energy,materials,meat-seafood,other');
assert.equal(categoryRegistry.flatMap(g=>g.items).length,19);
for(const g of categoryRegistry){assert.ok(html.includes('data-domestic-category="'+g.id+'"'));for(const item of g.items){assert.ok(item.embed.startsWith('https://www.thitruonghanghoa.com/nhung/'));assert.ok(item.source.startsWith('https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam'));}}
assert.ok(html.includes('id="domesticProductSelect"'));
assert.ok(js.includes('setupDomesticCommodityCategories();'));

const expectedDomesticGroups={"agriculture":["gia-ca-phe-hom-nay","gia-tieu-hom-nay","gia-lua-gao-hom-nay","gia-sau-rieng-hom-nay","gia-cao-su-hom-nay","gia-hat-dieu-hom-nay"],"metals":["gia-thep-hom-nay"],"energy":["gia-xang-dau-hom-nay"],"materials":["gia-phan-bon-hom-nay","gia-xi-mang-hom-nay","gia-cat-xay-dung-hom-nay","gia-da-xay-dung-hom-nay","gia-gach-xay-dung-hom-nay"],"meat-seafood":["gia-heo-hoi-hom-nay","gia-thit-trung-hom-nay","gia-thuy-san-hom-nay","gia-tom-hom-nay"],"other":["gia-trai-cay-hom-nay","gia-rau-cu-hom-nay"]};
const allDomesticProducts=categoryRegistry.flatMap(g=>g.items.map(x=>x.embed));
assert.equal(new Set(allDomesticProducts).size,19);
assert.equal([...html.matchAll(/data-domestic-category="([^"]+)"/g)].map(m=>m[1]).join(','),'agriculture,metals,energy,materials,meat-seafood,other');
for(const g of categoryRegistry)assert.equal(g.items.map(x=>x.embed.split('/').at(-1)).join(','),expectedDomesticGroups[g.id].join(','));
assert.ok(!html.includes('data-domestic-category="overview"'));
assert.ok(!html.includes('<option value="6">Heo hơi</option>'));
assert.equal(JSON.stringify(categoryRegistry),JSON.stringify(JSON.parse(fs.readFileSync('config/market-economic-source-routing.json','utf8')).commodity_daily.domestic_groups.groups));

assert.equal(categoryRegistry.find(g=>g.id==='meat-seafood').name,'Chăn nuôi – thủy sản');
assert.ok(html.includes('>Chăn nuôi – thủy sản</button>'));
assert.ok(!html.includes('>Thịt – Thủy sản</button>'));

// Supplement missing global commodity products with source-backed monthly benchmarks, never live quotes.
const wb=rows.filter(r=>String(r.id).startsWith('wb-monthly-'));
assert.equal(wb.length,60);
assert.equal(new Set(wb.map(r=>r.id)).size,60);
assert.deepEqual(Object.fromEntries(['agriculture','metals','energy','materials','meat-seafood'].map(g=>[g,wb.filter(r=>r.group===g).length])),{agriculture:29,metals:10,energy:8,materials:10,'meat-seafood':3});
for(const r of wb){assert.equal(r.scope,'global');assert.equal(r.isRealtime,false);assert.equal(r.priceType,'monthly_average');assert.equal(r.frequency,'monthly');assert.ok(r.sourceUrl.startsWith('https://thedocs.worldbank.org/'));assert.ok(r.referenceUrl.startsWith('https://www.thitruonghanghoa.com/'));assert.equal(r.releaseDate,'2026-12-02');assert.deepEqual(r.observations.map(o=>o.date),['2026-09-30','2026-10-31','2026-11-30']);assert.ok(r.observations.every(o=>Number.isFinite(o.value)&&o.value>0));assert.equal(r.value,r.observations.at(-1).value);assert.equal(r.date,r.observations.at(-1).date);}
for(const [id,value,unit] of [['urea',414.4,'USD/tấn'],['nickel',15646,'USD/tấn'],['gas-eu',28.37,'USD/MMBtu'],['rubber-tsr20',2.42,'USD/kg'],['plywood',343.4,'US cent/tấm']]){const r=wb.find(x=>x.id==='wb-monthly-'+id);assert.equal(r.value,value);assert.equal(r.unit,unit);}
assert.equal([...html.matchAll(/data-global-reference-group="([^"]+)"/g)].map(m=>m[1]).join(','),'agriculture,metals,energy,materials,meat-seafood');
assert.ok(html.includes('id="globalCommodityReference"')&&js.includes('renderGlobalCommodityReference();'));
assert.ok(html.includes('World Bank – Pink Sheet')&&html.includes('Báo cáo đối chiếu Thị Trường Hàng Hóa'));

// Render the real function with a minimal DOM to catch incorrect selectors or date/URL parsing.
const viewNodes={'#globalCommodityReference':{},'#globalCommodityReferenceStatus':{},'#globalReferenceOfficialSource':{},'#globalReferenceRelease':{}};
const viewButtons=['agriculture','metals','energy','materials','meat-seafood'].map(group=>({dataset:{globalReferenceGroup:group},getAttribute:()=>group==='metals'?'true':'false'}));
const renderCode=js.split('  // World Bank published monthly averages')[1].split('  function updateMarketSource')[0].replace(/^.*?\n/,'');
vm.runInNewContext(renderCode+'\nrenderGlobalCommodityReference();',{state:{commodities:rows},$:key=>viewNodes[key],$$:()=>viewButtons,escapeHtml:v=>String(v),fmt:v=>v===null?'—':String(v),dateFmt:v=>v});
assert.equal((viewNodes['#globalCommodityReference'].innerHTML.match(/<tr>/g)||[]).length,11);
assert.ok(viewNodes['#globalCommodityReference'].innerHTML.includes('11/2026'));
assert.ok(viewNodes['#globalCommodityReference'].innerHTML.includes('Nickel'));
assert.equal(viewNodes['#globalCommodityReferenceStatus'].textContent,'10 mặt hàng · 11/2026');
