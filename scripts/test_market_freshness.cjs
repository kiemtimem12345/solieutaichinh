const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('assets/app.js','utf8');
const rows=JSON.parse(fs.readFileSync('data/market-prices.json','utf8')).data;
assert.ok(rows.every(r=>['domestic','global'].includes(r.scope)&&r.isRealtime===false));
assert.equal(rows.filter(r=>String(r.id).startsWith('moit-')&&r.scope==='domestic').length,4);
assert.ok(rows.filter(r=>String(r.id).startsWith('eia-')).every(r=>r.scope==='global'));
assert.ok(rows.filter(r=>[33392,33408].includes(r.id)).every(r=>r.scope==='domestic'));
assert.ok(html.indexOf('commodity-domestic-column')<html.indexOf('domesticCommodityFrame'));
assert.ok(!html.includes('commodity-global-column')&&!html.includes('globalOnlineQuotes'));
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
for(const id of ['domesticCommodityFrame','domesticCommodityHistory','forexOnlineQuotes','stockActualChartGrid'])assert.ok(html.includes('id="'+id+'"'),id+' retained');
assert.ok(!js.includes('function renderCommodities('));
assert.ok(js.includes('renderDomesticCommodityHistory();'));
assert.ok(js.includes('updateBrentHighlight();'));

// The obsolete daily movers banner was removed at user request; retain underlying snapshot.
for(const id of ['bien-dong-manh','category-title-bien-dong-manh','trendingCommodityCards','trendingCommodityStatus'])assert.ok(!html.includes('id="'+id+'"'),id+' removed');
assert.ok(!html.includes('href="#bien-dong-manh"'));
assert.ok(!js.includes('loadTrendingCommodities'));
assert.ok(!js.includes("fetchDataFile('trending-commodities.json')"));
assert.ok(fs.existsSync('data/trending-commodities.json'),'historical snapshot retained');
assert.ok(html.includes('id="domesticCommodityFrame"'));

// Full-width domestic commodity section with scoped theme and forex provider branding retained.
const css=fs.readFileSync('assets/styles.css','utf8');
assert.ok(html.includes('commodity-domestic-column')&&!html.includes('commodity-global-column'));
assert.ok(css.includes('#hang-hoa .commodity-market-split{width:100%;grid-template-columns:minmax(0,1fr)'));
assert.ok(css.includes('--commodity-header:#e8e5fb'));
assert.ok(css.includes('max-width:none;height:560px'));
assert.ok(html.includes('class="commodity-supplemental"'));
assert.ok(!js.includes('https://www.thitruonghanghoa.com/nhung/gia-ca-thi-truong-viet-nam'),'aggregate iframe removed');
assert.ok(js.includes("https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js"));

// Remove the old gold history panel; retain historical gold data.
for(const id of ['gold-finance','goldDataContent','goldDataUpdated']){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed');
 assert.ok(!html.includes('href="#'+id+'"'),id+' no stale link');
 assert.ok(!js.includes("'#"+id+"'"),id+' no obsolete selector');
}
assert.ok(!html.includes('Vàng và tài chính liên quan'));
assert.ok(html.includes('Xem thêm giá xăng dầu điều hành và xuất nhập khẩu'));
const historicalCategories=JSON.parse(fs.readFileSync('data/category-data.json','utf8')).data;
for(const category of ['gold-doji-buy','gold-btmc-buy','gold-btmc-sell'])assert.ok(historicalCategories.some(row=>row.category===category),category+' retained');
assert.ok(!js.includes('CMCMARKETS:GOLD'),'removed global widget no longer registers gold quotes');

// Eight visible categories cover 19 provider domestic embeds and two distinctly labeled international references.
const categoryRegistry=vm.runInNewContext(js.split('// BEGIN domestic commodity category registry')[1].split('// END domestic commodity category registry')[0].replace(/^.*?\n/,'')+'\nDOMESTIC_COMMODITY_GROUPS');
assert.equal(categoryRegistry.map(g=>g.id).join(','),'agriculture,metals,energy,gold,materials,meat-seafood,food,fruit');
const items=categoryRegistry.flatMap(g=>g.items);
const embeds=items.filter(i=>i.embed);
const refs=items.filter(i=>i.referenceId);
assert.equal(embeds.length,19);
assert.equal(new Set(embeds.map(x=>x.embed)).size,19);
assert.equal(refs.length,2);
for(const g of categoryRegistry){assert.ok(html.includes('data-domestic-category="'+g.id+'"'));for(const item of g.items){if(item.embed){assert.ok(item.embed.startsWith('https://www.thitruonghanghoa.com/nhung/'));assert.ok(item.source.startsWith('https://www.thitruonghanghoa.com/gia-ca-thi-truong-viet-nam'));assert.ok(!item.referenceId);}else if(item.retailMode){assert.ok(['lpg','lng','gold'].includes(item.retailMode));assert.ok(item.source.startsWith('https://'));assert.ok(!item.referenceId);}else if(item.agriKey&&!item.referenceId){assert.ok(item.agriUrl.startsWith('https://banggianongsan.com/'));assert.equal(item.source,item.agriUrl);}else if(item.officialKey&&!item.referenceId){assert.ok(/^https:\/\/(socongthuong\.daklak\.gov\.vn|thitruongnongsan\.gov\.vn)\//.test(item.source));assert.ok(!item.agriUrl);}else{assert.ok(item.referenceId);assert.ok(item.source.startsWith('https://www.thitruonghanghoa.com/gia-hang-hoa/'));const r=rows.find(r=>r.id===item.referenceId);assert.ok(r&&r.scope==='global'&&r.isRealtime===false&&r.priceType==='monthly_average');}}}
assert.ok(html.includes('id="domesticProductButtons"'));
assert.ok(!html.includes('id="domesticProductSelect"'));
assert.ok(js.includes('setupDomesticCommodityCategories();'));
const expectedDomesticGroups={"agriculture":["gia-ca-phe-hom-nay","gia-tieu-hom-nay","gia-cao-su-hom-nay","gia-hat-dieu-hom-nay","gia-sau-rieng-hom-nay"],"metals":["gia-thep-hom-nay"],"energy":["gia-xang-dau-hom-nay"],"gold":[],"materials":["gia-phan-bon-hom-nay","gia-xi-mang-hom-nay","gia-cat-xay-dung-hom-nay","gia-da-xay-dung-hom-nay","gia-gach-xay-dung-hom-nay"],"meat-seafood":["gia-heo-hoi-hom-nay","gia-thit-trung-hom-nay","gia-thuy-san-hom-nay","gia-tom-hom-nay"],"food":["gia-lua-gao-hom-nay","gia-rau-cu-hom-nay"],"fruit":["gia-trai-cay-hom-nay"]};
assert.equal([...html.matchAll(/data-domestic-category="([^"]+)"/g)].map(m=>m[1]).join(','),'agriculture,metals,energy,gold,materials,meat-seafood,food,fruit');
for(const g of categoryRegistry)assert.equal(g.items.filter(x=>x.embed).map(x=>x.embed.split('/').at(-1)).join(','),expectedDomesticGroups[g.id].join(','));
assert.ok(!html.includes('data-domestic-category="overview"')&&!html.includes('data-domestic-category="other"'));
assert.equal(JSON.stringify(categoryRegistry),JSON.stringify(JSON.parse(fs.readFileSync('config/market-economic-source-routing.json','utf8')).commodity_daily.domestic_groups.groups));
assert.equal(categoryRegistry.find(g=>g.id==='meat-seafood').name,'Chăn nuôi – thủy sản');
assert.equal(categoryRegistry.find(g=>g.id==='food').items.map(i=>i.label).join(','),'Lúa gạo,Rau củ bán lẻ,Đậu nành (đậu tương),Ngô (bắp),Khoai lang');
assert.equal(refs.map(i=>i.referenceId).join(','),'wb-monthly-soybeans,wb-monthly-maize');
assert.ok(categoryRegistry.find(g=>g.id==='meat-seafood').items.find(i=>i.retailReference).embed.endsWith('gia-tom-hom-nay'));
assert.ok(html.includes('>Chăn nuôi – thủy sản</button>')&&html.includes('>Lương thực</button>')&&html.includes('>Trái cây</button>'));
assert.ok(html.includes('Không dùng giá thế giới thay giá nội địa.'));
assert.ok(html.includes('id="domesticShrimpRetailFrame" data-src="https://www.thitruonghanghoa.com/nhung/gia-thuy-san-hom-nay"'));
assert.ok(!html.includes('>Ngành nghề khác</button>')&&!html.includes('>Thịt – Thủy sản</button>'));
// Verify actual reference renderer and rejection of domestic, mislabeled/live or missing data.
const foodHost={hidden:false,dataset:{referenceId:'wb-monthly-soybeans'}},foodData={};
const foodCode=js.split('  // Food reference prices')[1].split('  function setupDomesticCommodityCategories')[0].replace(/^.*?\n/,'');
const renderFood=foodRows=>vm.runInNewContext(foodCode+'\nrenderDomesticFoodReference();',{state:{commodities:foodRows},$:key=>key==='#domesticFoodReference'?foodHost:foodData,escapeHtml:v=>String(v),fmt:v=>String(v),dateFmt:v=>v});
renderFood(rows);assert.ok(foodData.innerHTML.includes('508')&&foodData.innerHTML.includes('11/2026')&&foodData.innerHTML.includes('Giá thế giới'));
foodHost.dataset.referenceId='wb-monthly-maize';renderFood(rows);assert.ok(foodData.innerHTML.includes('211.8'));
foodHost.dataset.referenceId='wb-monthly-soybeans';renderFood([{...rows.find(r=>r.id==='wb-monthly-soybeans'),scope:'domestic'}]);assert.ok(foodData.textContent.includes('Chưa có'));
console.log('Visible domestic categories and food reference scope PASS');

// Supplement missing global commodity products with source-backed monthly benchmarks, never live quotes.
const wb=rows.filter(r=>String(r.id).startsWith('wb-monthly-'));
assert.equal(wb.length,60);
assert.equal(new Set(wb.map(r=>r.id)).size,60);
assert.deepEqual(Object.fromEntries(['agriculture','metals','energy','materials','meat-seafood'].map(g=>[g,wb.filter(r=>r.group===g).length])),{agriculture:29,metals:10,energy:8,materials:10,'meat-seafood':3});
for(const r of wb){assert.equal(r.scope,'global');assert.equal(r.isRealtime,false);assert.equal(r.priceType,'monthly_average');assert.equal(r.frequency,'monthly');assert.ok(r.sourceUrl.startsWith('https://thedocs.worldbank.org/'));assert.ok(r.referenceUrl.startsWith('https://www.thitruonghanghoa.com/'));assert.equal(r.releaseDate,'2026-12-02');assert.deepEqual(r.observations.map(o=>o.date),Array.from({length:11},(_,i)=>new Date(Date.UTC(2026,i+1,0)).toISOString().slice(0,10)));assert.ok(r.observations.every(o=>Number.isFinite(o.value)&&o.value>0));assert.ok(r.observations.slice(0,8).every(o=>o.sourceUrl.startsWith('https://thedocs.worldbank.org/')&&o.releaseDate>o.date));assert.equal(r.value,r.observations.at(-1).value);assert.equal(r.date,r.observations.at(-1).date);}
for(const [id,value,unit] of [['urea',414.4,'USD/tấn'],['nickel',15646,'USD/tấn'],['gas-eu',28.37,'USD/MMBtu'],['rubber-tsr20',2.42,'USD/kg'],['plywood',343.4,'US cent/tấm']]){const r=wb.find(x=>x.id==='wb-monthly-'+id);assert.equal(r.value,value);assert.equal(r.unit,unit);}
// Remove the standalone global monthly and online panels, preserving the snapshot and domestic food references.
for(const marker of ['commodity-global-column','global-reference-panel','globalCommodityReference','globalCommodityReferenceStatus','globalReferenceRelease','globalReferenceOfficialSource','globalOnlineQuotes','globalOnlineQuotesStatus','data-global-reference-group','Giá hàng hóa thế giới · trực tuyến / theo tháng','Giá hàng hóa thế giới trực tuyến']){
 assert.ok(!html.includes(marker),marker+' removed from HTML');
}
for(const marker of ['renderGlobalCommodityReference','setupGlobalCommodityReference','globalCommodityReference','globalOnlineQuotes','data-global-reference-group'])assert.ok(!js.includes(marker),marker+' removed from runtime');
assert.ok(!css.includes('commodity-global-column')&&!css.includes('global-reference-panel')&&!css.includes('globalOnlineQuotes'));
assert.ok(html.includes('id="forexOnlineQuotes"')&&js.includes('forexOnlineQuotes'));
assert.ok(html.includes('id="domesticFoodReference"')&&js.includes('renderDomesticFoodReference();'));
console.log('Standalone world commodity panels removed; domestic price tabs, food reference data, and forex retained');

// User removed the supplementary data section, not the underlying snapshots or other dashboards.
for(const id of ["bo-sung-chi-tieu","category-title-bo-sung-chi-tieu","propertyBondsUpdated","propertyBondsTable","propertyBondsChart","propertyBondsNote","rubberExportsUpdated","rubberExportsTable","rubberExportsChart","rubberExportsNote","rubberImportsUpdated","rubberImportsTable","rubberImportsChart","rubberImportsNote","creditBalanceUpdated","creditBalanceTable","creditBalanceChart","creditBalanceNote","creditGrowthTable","creditGrowthChart","creditGrowthNote","globalRiceUpdated","globalRiceTable","globalRiceChart","globalRiceNote","globalRubberUpdated","globalRubberTable","globalRubberChart","globalRubberNote","globalSteelUpdated","globalSteelTable","globalSteelChart","globalSteelNote","housingCpiUpdated","housingCpiTable","housingCpiChart","housingCpiNote"]){
 assert.ok(!html.includes('id="'+id+'"'),id+' removed');
 assert.ok(!html.includes('href="#'+id+'"'),id+' no broken link');
 assert.ok(!js.includes("'#"+id+"'"),id+' no stale chart target');
}
assert.ok(!html.includes('SỐ LIỆU BỔ SUNG'));
for(const id of ["propertyDataTable","retailDataTable","exportsDataTable","importsDataTable","cpiDataTable","tang-truong-tin-dung","creditGrowthContent","creditGrowthUpdated","domesticCommodityFrame","nguon","stockActualChartGrid"])assert.ok(html.includes('id="'+id+'"'),id+' retained');
assert.equal((html.match(/id="creditGrowthUpdated"/g)||[]).length,1);
const savedCategoryRows=JSON.parse(fs.readFileSync('data/category-data.json','utf8')).data;
for(const key of ["corporate-bonds-property","agri-exports-rubber","agri-imports-rubber","credit-balance","credit-growth","global-rice","global-rubber","global-steel","housing-cpi"])assert.ok(savedCategoryRows.some(row=>row.category===key),key+' data retained');

assert.deepEqual(Array.from(items.filter(i=>i.retailMode).map(i=>i.retailMode)),['lpg','lng','gold']);
assert.ok(html.includes('id="dailyRetailMarket"'));

// Bounded local agricultural history: source routes, distinct bounds and missing days.
const agriHistoryCode=js.slice(js.indexOf('  function agriHistoryPoints('),js.indexOf('  function renderAgriPriceHistory('));
const agriPointTest=vm.runInNewContext(agriHistoryCode+"\nagriHistoryPoints({observations:[{date:'2026-12-25',low:10,high:20,sourceUrl:'https://banggianongsan.com/'},{date:'2026-12-27',low:11,high:21,sourceUrl:'https://banggianongsan.com/'},{date:'2027-01-01',low:1,high:2,sourceUrl:'https://banggianongsan.com/'}]},'2026-12-29')",{goldDayOffset:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)});
assert.equal(agriPointTest.rows.length,2);assert.equal(agriPointTest.points.length,3);assert.equal(agriPointTest.points[1].row,null);
assert.equal(items.filter(i=>i.agriKey).length,21);assert.equal(new Set(items.filter(i=>i.agriKey).map(i=>i.agriKey)).size,21);
assert.ok(html.includes('id="domesticAgriHistory"'));
const lineCode=js.slice(js.indexOf('  function commodityObservationLine('),js.indexOf('  function agriHistoryPoints('));
const observationLine=vm.runInNewContext(lineCode+'\ncommodityObservationLine()');
assert.equal(observationLine.showLine,true);assert.equal(observationLine.spanGaps,true);assert.equal(observationLine.tension,0);
const dash=(p0DataIndex,p1DataIndex,skip=false)=>Array.from(observationLine.segment.borderDash({p0:{skip},p1:{skip:false},p0DataIndex,p1DataIndex}));
assert.deepEqual(dash(10,11),[]);assert.deepEqual(dash(10,12),[5,4]);assert.deepEqual(dash(10,11,true),[5,4]);
assert.equal((js.match(/\.\.\.commodityObservationLine\(\)/g)||[]).length,3);
require('node:child_process').execFileSync('python',['scripts/sync_agri_reference.py','--self-test'],{stdio:'inherit'});

const market=JSON.parse(fs.readFileSync('data/market-prices.json','utf8'));
assert.ok(market.officialAgriHistory.length>=8);
for(const [key,freq,date,value] of [['watermelon','monthly','2026-01-31',11680],['watermelon','monthly','2026-07-31',10534],['dragonfruit','monthly','2026-01-31',22267],['dragonfruit','monthly','2026-07-31',13000],['watermelon','weekly','2026-01-16',9833],['watermelon','weekly','2026-02-27',9167],['durian','weekly','2026-01-16',61417],['durian','weekly','2026-02-27',78167],['durian','weekly','2026-11-27',60833],['durian','weekly','2026-12-04',64167],['dragonfruit','weekly','2026-01-16',17500],['dragonfruit','weekly','2026-02-27',23000],['dragonfruit','weekly','2026-11-27',16000],['dragonfruit','weekly','2026-12-04',16500]]){
 assert.ok(market.officialAgriHistory.some(s=>s.productKey===key&&s.frequency===freq&&s.observations.some(o=>o.date===date&&o.value===value&&o.sourceUrl.startsWith('https://thitruongnongsan.gov.vn/'))),key+' '+freq+' '+date+' preserved');
}
assert.ok(market.retailQuotes.some(r=>r.id==='lpg-pvgas-hn-45'&&r.date==='2026-12-29'&&r.value===2461515));
assert.ok(market.goldDailyHistory.some(r=>r.id==='gold-sjc-hcm-benchmark'&&r.date==='2026-12-29'&&r.buy===130400000&&r.sell===134400000));
assert.ok(market.agriPriceHistory.some(r=>r.productKey==='fertilizer'&&r.observations.some(o=>o.date==='2026-12-29')));
const officialCode=js.slice(js.indexOf('  function officialHistoryRows('),js.indexOf('  function renderOfficialAgriHistory('));
const officialValid=(s,today='2026-12-31')=>vm.runInNewContext(officialCode+'\nofficialHistoryRows(series,today)',{series:s,today});
const dakCode=js.slice(js.indexOf('  function mergeDakLakBulletins('),js.indexOf('  function vinhLongSeries('));
const dakTable=JSON.parse(html.split('id="dakLakPriceBulletins">')[1].split('</script>')[0]);
const withDak=table=>vm.runInNewContext(dakCode+'\nmergeDakLakBulletins(series,raw)',{series:market.officialAgriHistory,raw:JSON.stringify(table)});
const enriched=withDak(dakTable);
assert.equal(dakTable.rows.length,118);
assert.equal(new Set(dakTable.rows.map(r=>r[0])).size,118);
let newCount=0;
for(const [i,s] of enriched.entries()){
 const original=market.officialAgriHistory[i];
 if(original===s)continue;
 const dates=s.observations.map(o=>o.date);
 assert.equal(dates.join(),[...new Set(dates)].sort().join());
 assert.equal(officialValid(s,'2026-12-31').length,dates.length);
 assert.ok(original.observations.every(o=>s.observations.includes(o)));
 newCount+=dates.length-original.observations.length;
}
assert.equal(newCount,1693);
const october13=dakTable.rows.find(r=>r[0]==='2026-10-13');
assert.equal(october13[1],'https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-10-226-6535.html');
assert.equal(october13[2].filter(Boolean).length,15);
assert.deepEqual(october13[2].slice(12),[[93000],[139000],[65000,70000],null,null,[58000]]);
for(const [i,quote] of october13[2].entries()){
 if(!quote)continue;
 const series=enriched.find(s=>s.name===dakTable.columns[i][0]);
 const point=series.observations.find(o=>o.date===october13[0]);
 assert.equal(point.sourceUrl,october13[1]);
 assert.deepEqual(quote.length===2?[point.low,point.high]:[point.value],quote);
}
assert.equal(new Set(dakTable.rows.map(r=>r[1])).size,118);
for(const [day,id,coffee,pepper] of [["06-12",6308,85300,140000],
 ["07-02",6347,90400,137000],
 ["07-20",6378,97700,140000],
 ["07-21",6381,98000,140000],
 ["07-22",6388,98500,140000],
 ["07-23",6391,96600,140000],
 ["07-24",6393,96400,140000],
 ["07-28",6401,96000,140000],
 ["07-30",6408,98300,141000],
 ["07-31",6407,96500,141000],
 ["08-04",6410,96500,140000],
 ["08-05",6411,96500,140000],
 ["08-10",6427,96800,138000],
 ["08-13",6437,97300,138000],
 ["08-14",6438,96800,138000],
 ["08-20",6449,98300,138000],
 ["09-04",6469,94200,136500],
 ["11-05",6595,84000,136500],
 ["11-06",6598,84100,136500],
 ["11-12",6608,84300,138000],
 ["12-02",6651,73900,128000]]){
 const [,url,prices]=dakTable.rows.find(r=>r[0]==='2026-'+day);
 assert.ok(url.endsWith('-'+id+'.html'));
 assert.deepEqual(prices.slice(12,14),[[coffee],[pepper]]);
 const conflict=['07-20','07-21'].includes(day);
 assert.equal(prices.filter(Boolean).length,conflict?13:15);
 if(conflict)assert.deepEqual(prices.slice(3,5),[null,null]);
 assert.equal(prices[14].length,2);
 assert.equal(prices[16].length,2);
}
const dakCoffee=ss=>ss.find(s=>s.name.startsWith('Cà phê nhân xô · Đắk Lắk · giá bình quân tại mốc bản tin'));
assert.equal(dakCoffee(enriched).observations.at(-1).value,74000);
assert.equal(dakCoffee(enriched).observations.find(o=>o.date==='2026-03-03').value,95500);
assert.equal(enriched.find(s=>s.name.startsWith('Hồ tiêu · Đắk Lắk · giá thu mua')).observations.at(-1).value,136000);
const [dd,du,dp]=dakTable.rows.at(-1);
for(const rows of [[[dd,du.replace('.gov.vn/','.gov.vn.invalid/'),dp]],[[dd,du,dp],[dd,du,dp]],[['2026-02-30',du,dp]]]){
 assert.equal(dakCoffee(withDak({...dakTable,rows})).observations.length,dakCoffee(market.officialAgriHistory).observations.length);
}
const farmCode=js.slice(js.indexOf('  function vinhLongSeries('),js.indexOf('  function officialHistoryRows('));
const farmRaw=html.split('id="vinhLongFarmPrices">')[1].split('</script>')[0];
const farm=vm.runInNewContext(farmCode+'\nvinhLongSeries(raw)',{raw:farmRaw});
assert.equal(farm.length,38);
const potatoMerge=items=>vm.runInNewContext(farmCode+'\nwithVinhLongPotatoHighs(items)',{items});
const highSeries=items=>items.find(s=>s.name.startsWith('Khoai lang tím Nhật loại xô'));
const combined=potatoMerge([...market.officialAgriHistory,...farm]);
const highs=highSeries(combined);
assert.equal(officialValid(highs).length,86);
assert.equal(highs.observations[0].value,498000);
assert.equal(highs.observations.find(o=>o.date==='2026-03-17').value,620000);
assert.equal(highs.observations.find(o=>o.date==='2026-05-11').value,402000);
assert.equal(highSeries(potatoMerge(combined)).observations.length,86);
assert.equal(highSeries(market.officialAgriHistory).observations.length,1);
assert.equal(farm.reduce((sum,s)=>sum+s.observations.length,0),2377);
for(const s of farm){
 assert.equal(officialValid(s).length,s.observations.length);
 assert.equal(new Set(s.observations.map(o=>o.date)).size,s.observations.length);
}
const surveyFor=(name,date)=>farm.find(s=>s.name.startsWith(name)).observations.find(o=>o.date===date);
const summerRice=farm.filter(s=>s.name.includes('vụ Hè Thu'));
assert.deepEqual(Array.from(summerRice,s=>s.observations.length),[23,23,10]);
assert.ok(summerRice.every(s=>s.unit==='đồng/kg'&&s.frequency==='survey'&&s.productKey==='rice'));
assert.equal(surveyFor('Lúa OM 18 (ướt) vụ Hè Thu','2026-07-10').sourceUrl,'https://giaca.nsvl.com.vn/Info.aspx?id=1072026102727281');
assert.equal(surveyFor('Lúa OM 5454','2026-03-20').high,5800);
assert.equal(surveyFor('Lúa OM 5451','2026-03-27').high,5700);
assert.equal(surveyFor('Lúa OM 5454','2026-03-27'),undefined);
assert.equal(surveyFor('Lúa ML','2026-09-07'),undefined);
assert.equal(surveyFor('Lúa OM 18','2026-03-02'),undefined);
assert.equal(surveyFor('Tôm sú loại 20','2026-01-30'),undefined);
assert.equal(surveyFor('Xà lách xoong','2026-06-15'),undefined);
assert.equal(surveyFor('Dừa Xiêm xanh','2026-05-22').value,170000);
assert.equal(farm.filter(s=>s.unit==='đồng/chục'&&s.observations.length===91).length,3);
const khoai=farm.find(s=>s.productKey==='sweetpotato');
assert.equal(khoai.observations.length,85);
assert.equal(khoai.observations[0].low,8000);
assert.equal(khoai.observations.find(o=>o.date==='2026-05-11').high,6700);
assert.equal(officialValid({...khoai,observations:[{...khoai.observations[0],sourceUrl:'https://nongnghiep.nsvl.com.vn.invalid/Info.aspx?id=51202614321117'}]}).length,0);
assert.equal(farm[0].observations.length,88);
assert.equal(highs.observations.at(-1).value,696000);
assert.equal(khoai.observations.at(-1).high,11600);
assert.equal(farm[0].observations.at(-1).sourceUrl,'https://giaca.nsvl.com.vn/Info.aspx?id=281220269528298');
assert.equal(farm[0].observations.at(-1).low,36500);
assert.equal(officialValid({...khoai,observations:[{...khoai.observations.at(-1),sourceUrl:'https://giaca.nsvl.com.vn.invalid/Info.aspx?id=281220269528298'}]}).length,0);
for(const [date,,portal] of JSON.parse(farmRaw).dates){
 if(portal!=='giaca'||date<'2026-11-30')continue;
 const surveyed=farm.filter(s=>s.observations.some(o=>o.date===date));
 assert.equal(surveyed.length,27);
 assert.equal(surveyed.filter(s=>s.name.includes('vụ Thu Đông')).length,2);
 assert.ok(!surveyed.some(s=>/Đông Xuân|Ri 6/.test(s.name)));
}
const choLach=farm.find(s=>s.name.startsWith('Sầu riêng Ri 6 (loại xô) (Chợ Lách'));
assert.equal(choLach.observations.length,22);
assert.equal(choLach.observations[0].date,'2026-05-08');
assert.equal(choLach.observations.at(-1).date,'2026-07-20');
assert.equal(choLach.observations.at(-1).high,27000);
assert.equal(farm.find(s=>s.name.startsWith('Sầu riêng Ri 6 (loại xô) (An Bình')).observations.length,1);
for(const date of ['05-22','05-25','06-15','06-19','06-22']){
 assert.ok(!khoai.observations.some(o=>o.date==='2026-'+date));
 assert.ok(!highs.observations.some(o=>o.date==='2026-'+date));
}
// Only matching rows in the two bulletins dated 17 August.
const aug17=farm.flatMap(s=>s.observations.filter(o=>o.date==='2026-08-17'));
assert.equal(aug17.length,19);
assert.ok(aug17.every(o=>o.sourceUrl==='https://giaca.nsvl.com.vn/Info.aspx?id=178202694929794'));
assert.equal(surveyFor('Dừa Xiêm xanh','2026-08-17').value,75000);
assert.equal(surveyFor('Tôm thẻ chân trắng loại 20','2026-08-17').low,148000);
assert.equal(surveyFor('Cá điêu hồng','2026-08-17').high,47000);
for(const name of ['Lúa ','Cá tra','Heo hơi','Mít Thái','Xà lách xoong','Khoai lang','Tôm sú loại 20']){
 assert.ok(farm.filter(s=>s.name.startsWith(name)).every(s=>!s.observations.some(o=>o.date==='2026-08-17')));
}
assert.ok(farm.every(s=>!s.observations.some(o=>o.date==='2026-08-21')));
assert.ok(!highs.observations.some(o=>o.date==='2026-08-17'));
assert.equal(farm[0].observations.some(o=>o.date==='2026-01-16'),false);
assert.equal(market.officialAgriHistory.find(s=>s.name.startsWith('Mít Thái siêu sớm')).observations.at(-1).low,35000);
for(const series of market.officialAgriHistory){
 assert.equal(series.scope,'domestic');assert.equal(officialValid(series).length,series.observations.length,series.name+' source/date/values');
 assert.equal(new Set(series.observations.map(o=>o.date)).size,series.observations.length);
 assert.ok(series.observations.every(o=>o.date.startsWith('2026-')));
}
assert.equal(items.filter(i=>i.officialKey).map(i=>i.officialKey).join(','),'steel,cement,sand,stone,brick,hog,cattle,seafood,shrimp,honey,vegetables,fruit-retail,mango');
for(const key of ['rice','shrimp','hog','seafood','fertilizer','steel','cement','sand','stone','brick'])assert.ok(market.officialAgriHistory.some(s=>s.productKey===key));

const cropSeries=market.officialAgriHistory.filter(s=>s.sourceName==='Sở Công Thương Đắk Lắk · bản tin giá tham khảo'&&['rubber','cashew','cacao','macadamia'].includes(s.productKey));
assert.deepEqual(cropSeries.map(s=>[s.productKey,s.observations.length]),[['rubber',101],['cashew',58],['cashew',43],['cacao',99],['macadamia',98],['cashew',138],['cashew',80],['cashew',139],['cashew',80]]);
for(const s of cropSeries) {
 assert.equal(s.frequency,'bulletin');assert.equal(officialValid(s).length,s.observations.length);
 assert.ok(s.observations.every(o=>o.sourceUrl.startsWith('https://socongthuong.daklak.gov.vn/')&&o.periodLabel.startsWith('Bản tin ')&&o.evidenceLocator.includes('không xác nhận ngày giao dịch')));
}
const cashewBulletins=new Map(enriched.filter(s=>s.productKey==='cashew'&&s.name.includes('Bình Phước')).flatMap(s=>Array.from(s.observations,o=>[o.date,o.sourceUrl])));
assert.equal(cashewBulletins.size,219);
const ri6Dates=["2026-11-25","2026-11-26","2026-11-27","2026-11-30","2026-12-01","2026-12-02","2026-12-03","2026-12-04","2026-12-07","2026-12-08","2026-12-09","2026-12-10","2026-12-11","2026-12-14","2026-12-15","2026-12-16","2026-12-17","2026-12-18","2026-12-21","2026-12-22","2026-12-23","2026-12-24","2026-12-25","2026-12-28","2026-12-29","2026-12-30","2026-12-31"];
for(const [kind,type,values] of [['dạt','range',[34000,35000]],['kém','point',[17000]]]){
 const matches=market.officialAgriHistory.filter(s=>s.name.startsWith('Sầu riêng Ri6 hàng '+kind+' · ĐBSCL ·'));
 assert.equal(matches.length,1);
 const s=matches[0];
 assert.deepEqual([s.productKey,s.unit,s.frequency,s.valueType,s.observations.length],['durian','đồng/kg','bulletin',type,27]);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.sourceUrl,...(type==='range'?[o.low,o.high]:[o.value])]),
   ri6Dates.map(date=>[date,cashewBulletins.get(date),...values]));
}

for(const [region,count,first,last] of [['Đắk Lắk',138,27000,28000],['Gia Lai',139,28400,29000]]){
 const [single,range]=cropSeries.filter(s=>s.productKey==='cashew'&&s.name.includes(region));
 assert.equal(single.observations.length,count);
 assert.equal(single.observations[0].value,first);
 assert.equal(single.observations.at(-1).value,last);
 assert.equal(single.observations.at(-1).date,'2026-09-04');
 assert.equal(range.observations[0].date,'2026-09-07');
 assert.equal(range.observations.length,80);
 assert.ok(range.observations.every(o=>o.low===25000&&o.high===30000));
 const byDay=new Map([...single.observations,...range.observations].map(o=>[o.date,o.sourceUrl]));
 assert.equal(byDay.size,count+80);
 for(const [date,url] of cashewBulletins)assert.equal(byDay.get(date),region==='Đắk Lắk'&&date==='2026-03-06'?undefined:url);
}
assert.equal(cropSeries[0].unit,'đồng/độ TSC/kg');
assert.equal(cropSeries[0].observations.find(o=>o.date==='2026-07-10').value,545);
assert.equal(cropSeries[1].observations.at(-1).value,29200);
assert.deepEqual([cropSeries[2].observations.at(-1).low,cropSeries[2].observations.at(-1).high],[30000,35000]);
assert.deepEqual([cropSeries[3].observations.at(-1).low,cropSeries[3].observations.at(-1).high],[70000,79000]);
assert.deepEqual([cropSeries[4].observations.at(-1).low,cropSeries[4].observations.at(-1).high],[73000,83000]);
assert.ok(cropSeries[3].name.includes('không nêu vùng'));
assert.equal(officialValid({...cropSeries[0],observations:[{...cropSeries[0].observations[0],sourceUrl:'https://socongthuong.daklak.gov.vn.evil.example/x'}]}).length,0);

const avocado=market.officialAgriHistory.filter(s=>s.productKey==='avocado');
assert.equal(avocado.length,5);
for(const s of avocado){assert.equal(s.frequency,'bulletin');assert.equal(s.valueType,'range');assert.equal(s.unit,'đồng/kg');assert.equal(s.observations.length,98);assert.equal(s.observations[0].date,'2026-02-05');assert.equal(s.observations.at(-1).date,'2026-12-29');assert.equal(officialValid(s).length,98);}
assert.deepEqual(avocado.map(s=>[s.observations.at(-1).low,s.observations.at(-1).high]),[[18000,35000],[25000,45000],[18000,35000],[35000,55000],[35000,55000]]);
assert.deepEqual(avocado.map(s=>[s.observations.find(o=>o.date==='2026-08-07').low,s.observations.find(o=>o.date==='2026-08-07').high]),[[18000,35000],[25000,40000],[20000,35000],[35000,55000],[35000,55000]]);

const addedCommodity=market.officialAgriHistory.filter(s=>s.productKey==='honey'||(s.productKey==='mango'&&s.name.startsWith('Xoài Cát Chu · ĐBSCL'))||(['banana','coconut','chili'].includes(s.productKey)&&s.frequency==='bulletin'&&!s.sourceName.includes('giá tham khảo theo bản tin'))||(['coffee','pepper','durian'].includes(s.productKey)&&s.sourceName==='Sở Công Thương Đắk Lắk · bản tin giá tham khảo'));
assert.deepEqual(addedCommodity.map(s=>[s.productKey,s.observations.length]),[['honey',100],['honey',100],['coffee',101],['pepper',101],['durian',58],['durian',12],['durian',54],['durian',16],['mango',21],['mango',5],['banana',2],['coconut',3],['chili',1],...Array.from({length:6},()=>['durian',15]),...[77,2,53,26,25,36,16,10,3,7,6,37,20,20,11,80,8,83,87,87,27,27].map(n=>['durian',n])]);
assert.ok(market.officialAgriHistory.reduce((n,s)=>n+s.observations.length,0)>=2018);
for(const s of addedCommodity){
 assert.equal(officialValid(s).length,s.observations.length);
 assert.ok(s.observations.every(o=>o.evidenceLocator&&o.periodLabel));
 assert.equal(officialValid({...s,observations:[{...s.observations[0],sourceUrl:s.observations[0].sourceUrl.replace(/^(https:\/\/[^/]+)/,'$1.evil.example')}]}).length,0);
}
assert.deepEqual(addedCommodity.slice(0,2).map(s=>[s.unit,s.observations.at(-1).low,s.observations.at(-1).high]),[['đồng/lít',250000,450000],['đồng/lít',250000,400000]]);
assert.deepEqual(addedCommodity.slice(2,4).map(s=>s.observations.at(-1).value),[74600,133500]);
assert.deepEqual(addedCommodity.slice(4,8).map(s=>s.valueType),['range','point','range','point']);
assert.equal(addedCommodity[5].observations.at(-1).value,87000);
assert.deepEqual([addedCommodity[6].observations.at(-1).low,addedCommodity[6].observations.at(-1).high],[50000,70000]);
assert.equal(addedCommodity[8].observations.at(-1).value,23500);
assert.deepEqual(addedCommodity[9].observations.map(o=>o.value),[24136,25800,12500,20048,23700]);
assert.equal(addedCommodity[11].unit,'đồng/chục 12 trái');
assert.deepEqual(addedCommodity.slice(10,13).map(s=>[s.observations[0].low,s.observations[0].high]),[[16000,18000],[35000,70000],[20000,25000]]);
const districtFruitPrices=[
 ["Dưa hấu · Đồng Tháp","watermelon",[14667,15000,14833,14333,12833,15333,13667,14167,13333,13000,12000,12667,12167,12333,12667,12000,11667,11667,12000,11333]],
 ["Dưa hấu · TP. Cần Thơ","watermelon",[8000,8000,8000,8000,7500,7000,7000,7000,7000,7000,7000,7000,7000,7000,7000,7000,8000,8000,7000,7000]],
 ["Dưa hấu · Vĩnh Long","watermelon",[6500,6500,6500,6500,7000,6500,7000,6500,6500,6500,6500,6500,6500,6500,6500,6500,6500,6400,6400,6400]],
 ["Dưa leo · Đồng Tháp","vegetables",[10000,9200,9600,10000,12000,10000,10000,10000,10000,10000,10000,10500,11000,10000,10000,10250,10250,10000,10000,12000]],
 ["Dưa leo · TP. Cần Thơ","vegetables",[12000,13000,12000,8000,9000,7000,8000,8000,7000,7000,8000,7000,8000,8000,8000,8000,9000,9000,8000,8000]],
 ["Thanh long ruột trắng · Đồng Tháp","dragonfruit",[28000,25000,24000,30000,33500,34000,26000,24500,22000,22000,20000,19500,20000,19000,19000,18000,18000,17000,16500,17000]],
 ["Thanh long ruột trắng · Tây Ninh","dragonfruit",[10000,10000,15000,18000,7000,9000,10000,10000,8000,7000,7000,10000,10000,9000,8000,8500,8500,8000,7000,7000]],
 ["Xoài Cát Chu · Đồng Tháp","mango",[22000,22000,21000,27000,24000,24000,21333,20667,20000,20000,19000,18333,16667,16667,15333,15000,14000,12667,13333,18000]],
 ["Xoài Cát Chu · Vĩnh Long","mango",[25000,25000,25000,25000,26000,25000,25000,25000,24000,25000,25000,25000,25000,23000,23000,24000,25000,25000,25000,25000]],
 ["Xoài Cát Chu · An Giang","mango",[25000,25000,16000,9000,5000,5000,5000,5000,5000,2000,6000,2000,5000,5000,5000,5000,5000]]
];
const weeklySources=market.officialAgriHistory.find(s=>s.name==='Sầu riêng Ri 6 loại đẹp · TP. Cần Thơ · ước tính tuần theo bản tin').observations;
for(const [name,key,prices] of districtFruitPrices){
 const s=market.officialAgriHistory.find(s=>s.name===name+' · ước tính tuần theo bản tin');
 assert.equal(s.productKey,key);
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.frequency,'bulletin');
 const weeks=weeklySources.slice(name==='Xoài Cát Chu · An Giang'?3:0,20);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.value,o.sourceUrl,o.periodLabel]),
  weeks.map((o,i)=>[o.date,prices[i],o.sourceUrl,o.periodLabel]));
 assert.ok(s.observations.every(o=>o.evidenceLocator.includes(name)&&o.sourceUrl.endsWith('#page=7')));
}
const regionalDurianRows=[
 ["2026-02-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-02-2026-6137.html",[25000,28000],[60000,65000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-02-2026-6138.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-02-2026-6140.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-02-2026-6147.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-02-2026-6149.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-02-2026-6150.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-02-2026-6151.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-02-2026-6154.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-02-2026-6157.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-02-2026-6160.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-02-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-02-2026-6161.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-03-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-03-2026-6164.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-03-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-3-2026-6165.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-03-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-3-2026-6166.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]],
 ["2026-03-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-3-2026-6168.html",[25000,28000],[55000,60000],[25000,30000],[55000,60000],[25000,30000],[52000,54000]]
];
[
 "Sầu riêng Ri6 xô · Tây Nam Bộ · khoảng giá theo bản tin",
 "Sầu riêng Ri6 đẹp lựa · Tây Nam Bộ · khoảng giá theo bản tin",
 "Sầu riêng Ri6 xô · Đông Nam Bộ · khoảng giá theo bản tin",
 "Sầu riêng Ri6 đẹp lựa · Đông Nam Bộ · khoảng giá theo bản tin",
 "Sầu riêng Ri6 xô · Tây Nguyên · khoảng giá theo bản tin",
 "Sầu riêng Ri6 đẹp lựa · Tây Nguyên · khoảng giá theo bản tin"
].forEach((name,i)=>{
 const matches=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(matches.length,1);
 const [s]=matches;
 assert.equal(s.productKey,'durian');
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.valueType,'range');
 assert.equal(s.observations.length,15);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.sourceUrl,o.low,o.high]),regionalDurianRows.map(([date,url,...prices])=>[date,url,...prices[i]]));
});
const provincialRi6=[
 ["2026-05-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-5-2026-6275.html",[50000,55000],[35000,40000],[48000],[35000],null,null,null,null],
 ["2026-05-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-5-2026-6276.html",[47000,52000],[32000,35000],[50000],[35000],null,null,null,null],
 ["2026-05-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-5-2026-6279.html",[52000],[37000],[49000],[34000],null,null,null,null],
 ["2026-05-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-5-2026-6281.html",[52000],[37000],[49000],[34000],null,null,null,null],
 ["2026-05-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-5-2026-6282.html",[52000],[37000],[49000],[34000],null,null,null,null],
 ["2026-05-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-5-2026-6283.html",[50000,51000],[37000],[47000],[34000],null,null,null,null],
 ["2026-05-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-5-2026-6284.html",[40000,42000],[27000],[47000],[34000],null,null,null,null],
 ["2026-06-01","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-6-2026-6286.html",[40000,42000],[27000],[47000],[34000],null,null,null,null],
 ["2026-06-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-6-2026-6289.html",[42000,45000],[25000,30000],null,null,null,null,null,null],
 ["2026-06-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-6-2026-6294.html",[42000,45000],[25000,30000],null,null,null,null,null,null],
 ["2026-06-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-6-2026-6295.html",[42000,45000],[25000,30000],[41000],[26000],null,null,null,null],
 ["2026-06-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-6-2026-6296.html",[45000,48000],[30000,34000],null,null,null,null,null,null],
 ["2026-06-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-6-2026-6299.html",[45000,48000],[30000,34000],null,null,null,null,null,null],
 ["2026-06-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-2026-6303.html",null,null,[42000],[23000],null,null,null,null],
 ["2026-06-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-6-2026-6304.html",null,null,[42000],[23000],null,null,null,null],
 ["2026-06-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-6-2026-6307.html",null,null,[42000],[23000],null,null,null,null],
 ["2026-06-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-6-2026-6308.html",null,null,[42000],[23000],null,null,null,null],
 ["2026-06-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-6-2026-6311.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-6-2026-6312.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-6-2026-6323.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-6-2026-6326.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-6-2026-6327.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-6-2026-6329.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-6-2026-6331.html",null,null,[41000],[27000],null,null,null,null],
 ["2026-06-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-6-2026-6335.html",null,null,[42000,48000],null,null,null,null,null],
 ["2026-06-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-6-2026-6338.html",null,null,[40000,48000],null,null,null,null,null],
 ["2026-06-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-6-2026-6339.html",null,null,[40000,48000],null,null,null,null,null],
 ["2026-06-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-6-2026-6343.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-06-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-6-2026-6345.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-01","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-7-2026-6346.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-7-2026-6347.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-7-2026-6348.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6-7-2026-6350.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-7-2026-6351.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-7-2026-6353.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-9-7-2026-6355.html",null,null,[40000,45000],null,null,null,null,null],
 ["2026-07-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-7-2026-6357.html",null,null,[38000,42000],null,null,null,null,null],
 ["2026-07-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-7-2026-6363.html",null,null,[38000,42000],null,null,null,null,null],
 ["2026-07-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-7-2026-6364.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-7-2026-6369.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-7-2026-6371.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-7-2026-6374.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-7-2026-6378.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-7-2026-6381.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-7-2026-6388.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-7-2026-6391.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-7-2026-6393.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-7-2026-6397.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-7-2026-6401.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-7-2026-6403.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-7-2026-6408.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-07-31","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-31-7-2026-6407.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-08-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-8-2026-6409.html",null,null,[36000,42000],null,null,null,null,null],
 ["2026-08-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-8-2026-6410.html",null,null,[36000,42000],null,null,null,null,null],
 ["2026-08-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-8-2026-6411.html",null,null,[36000,42000],null,null,null,null,null],
 ["2026-08-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-8-2026-6417.html",null,null,[36000,42000],null,null,null,null,null],
 ["2026-08-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-8-2026-6426.html",null,null,[36000,42000],null,null,null,null,null],
 ["2026-08-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-8-2026-6427.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-08-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-8-2026-6431.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-08-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-8-2026-6434.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-08-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-13-8-2026-6437.html",null,null,[35000,42000],null,null,null,null,null],
 ["2026-08-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-14-8-2026-6438.html",null,null,null,null,[35000,38000],[20000,28000],null,null],
 ["2026-08-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-8-2026-6442.html",null,null,null,null,[38000,40000],[21000,25000],null,null],
 ["2026-08-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-8-2026-6443.html",null,null,null,null,[35000,40000],[20000,25000],null,null],
 ["2026-08-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-8-2026-6447.html",null,null,null,null,[35000,40000],[20000,25000],[35000],[20000]],
 ["2026-08-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay20-8-2026-6449.html",null,null,null,null,[35000,40000],[20000,25000],[35000],[20000]],
 ["2026-08-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-8-2026-6450.html",null,null,null,null,[38000,40000],[23000,28000],[35000],[20000]],
 ["2026-08-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-8-2026-6455.html",null,null,null,null,[35000,36000],[20000,21000],[35000],[20000]],
 ["2026-08-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-8-2026-6458.html",null,null,null,null,[35000],[20000],[35000],[22000]],
 ["2026-08-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-8-2026-6460.html",null,null,null,null,[35000],[20000],[35000],[22000]],
 ["2026-08-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-8-2026-6462.html",null,null,null,null,[35000],[20000],[35000],[22000]],
 ["2026-09-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-9-2026-6466.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-4-9-2026-6469.html",null,null,null,null,[35000],[20000],null,null],
 ["2026-09-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-9-2026-6472.html",null,null,null,null,[35000,36000],[20000,23000],[35000],[20000]],
 ["2026-09-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-9-2026-6473.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-9-2026-6474.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-9-2026-6475.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-9-2026-6477.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-9-2026-6486.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-9-2026-6488.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-9-2026-6490.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/gia-ca-thi-truong-ngay-17-09-2026-6493.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-09-2026-6495.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-9-2026-6496.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-9-2026-6501.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-9-2026-6505.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-9-2026-6507.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-9-2026-6509.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-9-2026-6513.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-9-2026-6514.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-09-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-9-2026-6517.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-10-2026-6522.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-10-2026-6523.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-10-2026-6526.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-10-2026-6529.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-10-2026-6530.html",null,null,null,null,[35000],[20000],[35000],[20000]],
 ["2026-10-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-10-2026-6532.html",null,null,null,null,[35000,40000],[25000],[35000],[20000]],
 ["2026-10-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-10-2026-6533.html",null,null,null,null,[35000,40000],[25000],[35000],[20000]],
 ["2026-10-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-10-226-6535.html",null,null,null,null,[35000,40000],[25000],[35000],[20000]],
 ["2026-10-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-10-2026-6536.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-10-2026-6539.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-10-2026-6557.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-101003-6561.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-10-2026-6562.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6563.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-10-2026-6566.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-10-2026-6568.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-10-2026-6569.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-10-2026-6571.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-10-2026-6573.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-10-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-10-2026-6577.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-2-11-2026-6589.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-11-2026-6591.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-11-2026-6592.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-11-2026-6595.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-06-11-2026-6598.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-11-2026-6600.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-11-2026-6602.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-nong-san-gia-ca-ngay-11-11-2026-6603.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-11-2026-6608.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-13-2026-6612.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-16-11-2026-6615.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-11-2026-6617.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-11-2026-6630.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-11-2026-6633.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-11-2026-6637.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-11-2026-6642.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-11-2026-6644.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-11-2026-6646.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-11-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-11-2026-6648.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-01","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-1-12-2026-6649.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-2-12-2026-6651.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-12-2026-6653.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-4-12-2026-6656.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-7-12-2026-6657.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-8-12-2026-6663.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-ca-nong-san-9-12-2026-6662.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-12-2026-6664.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-12-2026-6665.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-12-2026-6669.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-12-2026-6673.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-12-2026-6677.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-ngay-17-12-2026-6681.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-12-2026-6682.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-12-2026-6685.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-12-2026-6686.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-12-2026-6689.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-tin-gia-ca-ngay-24-12-2026-6690.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-25-12-2026-6692.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-28-12-2026-6707.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-29-12-2026-6714.html",null,null,null,null,[35000],[25000],[35000],[20000]],
 ["2026-12-31","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-31-12-2026-6719.html",null,null,null,null,[35000],[25000],[35000],[20000]]
];
[
 ["Sầu riêng Ri6 loại A · Bình Phước · khoảng giá công bố",0,"range"],
 ["Sầu riêng Ri6 loại A · Bình Phước · mức giá đơn công bố",0,"point"],
 ["Sầu riêng Ri6 loại B · Bình Phước · khoảng giá công bố",1,"range"],
 ["Sầu riêng Ri6 loại B · Bình Phước · mức giá đơn công bố",1,"point"],
 ["Sầu riêng Ri6 loại A · Tây Ninh · khoảng giá công bố",2,"range"],
 ["Sầu riêng Ri6 loại A · Tây Ninh · mức giá đơn công bố",2,"point"],
 ["Sầu riêng Ri6 loại B · Tây Ninh · mức giá đơn công bố",3,"point"],
 ["Sầu riêng Ri6 loại A · Đắk Lắk · khoảng giá công bố",4,"range"],
 ["Sầu riêng Ri6 loại A · Đắk Lắk · mức giá đơn công bố",4,"point"],
 ["Sầu riêng Ri6 loại B · Đắk Lắk · khoảng giá công bố",5,"range"],
 ["Sầu riêng Ri6 loại B · Đắk Lắk · mức giá đơn công bố",5,"point"],
 ["Sầu riêng Ri6 loại A · Gia Lai · mức giá đơn công bố",6,"point"],
 ["Sầu riêng Ri6 loại B · Gia Lai · mức giá đơn công bố",7,"point"]
].forEach(([name,column,type])=>{
 const matches=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(matches.length,1);
 const [s]=matches;
 assert.equal(s.productKey,'durian');
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.valueType,type);
 const expected=provincialRi6.filter(r=>r[column+2]?.length===(type==='range'?2:1)).map(r=>[r[0],r[1],...r[column+2]]);
 assert.equal(s.observations.length,expected.length);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.sourceUrl,...(type==='range'?[o.low,o.high]:[o.value])]),expected);
});
const ri6UnitSources=new Map([
 ["2026-09-21","https://congnghiepnongthon.vn/gia-sau-rieng-hom-nay-21-9-2026--sau-thai-giam-tai-dak-lak--gia-tiep-tuc-phan-hoa-5022.htm"],
 ["2026-09-22","https://index.vn/tin-tuc/gia-sau-rieng-ngay-hom-nay-22-9-dak-lak-giam-5-000-dong-kg-gia-lai-giu-gia-cao"],
 ["2026-09-23","https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2392026-thi-truong-bien-dong-a53732.html"],
 ["2026-09-24","https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2492026-on-dinh-sau-thai-dak-lak-cao-nhat-95000-dongkg-a53787.html"],
 ["2026-09-25","https://congnghiepnongthon.vn/gia-sau-rieng-hom-nay-25-9--mot-so-phan-hang-tang-tai-dong-bang-song-cuu-long-5234.htm"],
 ["2026-09-28","https://doanhnghiepkinhtexanh.vn/gia-sau-rieng-hom-nay-2892026-tang-tai-dong-bang-song-cuu-long-a53946.html"],
 ["2026-09-29","https://doanhnhan.congly.vn/nong-san-trong-nuoc-29-9-ca-phe-ho-tieu-di-ngang-gao-nguyen-lieu-tang-nhe.html"]
]);
for(const name of [
 "Sầu riêng Ri6 loại A · Đắk Lắk · mức giá đơn công bố",
 "Sầu riêng Ri6 loại B · Đắk Lắk · mức giá đơn công bố",
 "Sầu riêng Ri6 loại A · Gia Lai · mức giá đơn công bố",
 "Sầu riêng Ri6 loại B · Gia Lai · mức giá đơn công bố"
]){
 const s=market.officialAgriHistory.find(x=>x.name===name);
 const checked=officialValid(s).filter(o=>ri6UnitSources.has(o.date));
 assert.deepEqual(Array.from(checked,o=>[o.date,o.unitSourceUrl]),[...ri6UnitSources]);
 assert.ok(checked.every(o=>o.evidenceLocator.includes('đồng/kg')));
}
const ri6ByGrade=[
 ["2026-05-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-5-2026-6275.html",[46000,50000],[35000],null,null],
 ["2026-05-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-5-2026-6276.html",[48000,52000],[35000,37000],null,null],
 ["2026-05-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-5-2026-6279.html",[50000,52000],[35000,37000],null,null],
 ["2026-05-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-5-2026-6281.html",[50000,52000],[35000,37000],null,null],
 ["2026-05-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-5-2026-6282.html",[50000,52000],[35000,37000],null,null],
 ["2026-05-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-5-2026-6283.html",[49000],[35000,37000],null,null],
 ["2026-05-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-5-2026-6284.html",[40000,41000],[25000],null,null],
 ["2026-06-01","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-6-2026-6286.html",[40000,41000],[25000],null,null],
 ["2026-06-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-6-2026-6289.html",[41000,45000],[27000,30000],null,null],
 ["2026-06-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-6-2026-6294.html",[41000,45000],[27000,30000],null,null],
 ["2026-06-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-6-2026-6295.html",[41000],[26000],null,null],
 ["2026-06-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-6-2026-6296.html",[45000,48000],[30000,34000],null,null],
 ["2026-06-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-6-2026-6299.html",[45000,48000],[30000,34000],null,null],
 ["2026-06-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-2026-6303.html",[40000,45000],[27000,29000],null,null],
 ["2026-06-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-6-2026-6304.html",[40000,45000],[27000,30000],null,null],
 ["2026-06-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-6-2026-6307.html",[40000,45000],[27000,30000],null,null],
 ["2026-06-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-6-2026-6308.html",[40000,45000],[27000,30000],null,null],
 ["2026-06-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-6-2026-6311.html",[41000,45000],[26000,29000],null,null],
 ["2026-06-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-6-2026-6312.html",[41000,45000],[26000,29000],null,null],
 ["2026-06-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-6-2026-6323.html",[41000,45000],[26000,29000],null,null],
 ["2026-06-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-6-2026-6326.html",[40000,42000],[25000],null,null],
 ["2026-06-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-6-2026-6327.html",[40000,42000],[25000],null,null],
 ["2026-06-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-6-2026-6329.html",[40000,42000],[25000],null,null],
 ["2026-06-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-6-2026-6331.html",[40000,42000],[25000],null,null],
 ["2026-06-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-6-2026-6335.html",[42000,48000],[30000,38000],null,null],
 ["2026-06-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-6-2026-6338.html",[40000,48000],[30000,38000],null,null],
 ["2026-06-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-6-2026-6339.html",[40000,48000],[30000,38000],null,null],
 ["2026-06-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-6-2026-6343.html",[40000,45000],[30000,35000],null,null],
 ["2026-06-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-6-2026-6345.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-01","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-01-7-2026-6346.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-02-7-2026-6347.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-7-2026-6348.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6-7-2026-6350.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-7-2026-6351.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-7-2026-6353.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-9-7-2026-6355.html",[40000,45000],[30000,35000],null,null],
 ["2026-07-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-7-2026-6357.html",[38000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-13-7-2026-6363.html",[38000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-7-2026-6364.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-7-2026-6369.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-16-7-2026-6371.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-7-2026-6374.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-7-2026-6378.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-7-2026-6381.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-22-7-2026-6388.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-7-2026-6391.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-7-2026-6393.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-7-2026-6397.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-7-2026-6401.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-7-2026-6403.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-7-2026-6408.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-07-31","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-31-7-2026-6407.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-08-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-8-2026-6409.html",[36000,42000],[26000,30000],[16000,20000],[10000,15000]],
 ["2026-08-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-8-2026-6410.html",[36000,42000],[26000,30000],[16000,20000],[10000,15000]],
 ["2026-08-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-8-2026-6411.html",[36000,42000],[26000,30000],[16000,20000],[10000,15000]],
 ["2026-08-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-06-8-2026-6417.html",[36000,42000],[26000,30000],[16000,20000],[10000,15000]],
 ["2026-08-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-07-8-2026-6426.html",[36000,42000],[26000,30000],[16000,20000],[10000,15000]],
 ["2026-08-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-8-2026-6427.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-08-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-8-2026-6431.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-08-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-8-2026-6434.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-08-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-13-8-2026-6437.html",[35000,42000],[25000,30000],[15000,20000],[10000,15000]],
 ["2026-08-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-14-8-2026-6438.html",[37000,40000],[25000],null,null],
 ["2026-08-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-8-2026-6442.html",[37000,40000],[25000],null,null],
 ["2026-08-18","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-18-8-2026-6443.html",[37000,40000],[25000],null,null],
 ["2026-08-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-8-2026-6447.html",[37000,40000],[25000],null,null],
 ["2026-08-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay20-8-2026-6449.html",[37000,40000],[25000],null,null],
 ["2026-08-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-8-2026-6450.html",[37000,40000],[25000],null,null],
 ["2026-08-24","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-24-8-2026-6455.html",[37000,40000],[25000],null,null],
 ["2026-08-25","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-25-8-2026-6458.html",[37000,40000],[25000],null,null],
 ["2026-08-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-8-2026-6460.html",[37000,40000],[25000],null,null],
 ["2026-08-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-8-2026-6462.html",[37000,40000],[25000],null,null],
 ["2026-09-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-03-9-2026-6466.html",[37000,40000],[25000],null,null],
 ["2026-09-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/ban-tin-nong-san-ngay-4-9-2026-6469.html",[25000,35000],[22000],null,null],
 ["2026-09-07","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-7-9-2026-6472.html",[25000,35000],[22000],null,null],
 ["2026-09-08","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-08-9-2026-6473.html",[25000,35000],[22000],null,null],
 ["2026-09-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-9-2026-6474.html",[25000,35000],[22000],null,null],
 ["2026-09-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-9-2026-6475.html",[25000,35000],[22000],null,null],
 ["2026-09-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-9-2026-6477.html",[25000,35000],[22000],null,null],
 ["2026-09-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-9-2026-6486.html",[25000,35000],[22000],null,null],
 ["2026-10-14","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-14-10-2026-6536.html",null,null,null,[27000]],
 ["2026-10-15","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-15-10-2026-6539.html",null,null,null,[27000]],
 ["2026-10-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-10-2026-6557.html",null,null,null,[30000]],
 ["2026-10-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-101003-6561.html",null,null,null,[30000,33000]],
 ["2026-10-21","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-21-10-2026-6562.html",null,null,null,[30000,33000]],
 ["2026-10-22","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-6563.html",null,null,null,[30000,33000]],
 ["2026-10-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-10-2026-6566.html",null,null,null,[30000,33000]],
 ["2026-10-26","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-26-10-2026-6568.html",null,null,null,[30000,33000]],
 ["2026-10-27","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-27-10-2026-6569.html",null,null,null,[30000,33000]],
 ["2026-10-28","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-28-10-2026-6571.html",null,null,null,[30000,33000]],
 ["2026-10-29","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-29-10-2026-6573.html",null,null,null,[30000,33000]],
 ["2026-10-30","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-30-10-2026-6577.html",null,null,null,[30000,33000]],
 ["2026-11-02","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-2-11-2026-6589.html",null,null,null,[30000,33000]],
 ["2026-11-03","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-3-11-2026-6591.html",null,null,null,[30000,33000]],
 ["2026-11-04","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-04-11-2026-6592.html",null,null,null,[35000]],
 ["2026-11-05","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-05-11-2026-6595.html",null,null,null,[35000]],
 ["2026-11-06","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-06-11-2026-6598.html",null,null,null,[35000]],
 ["2026-11-09","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-09-11-2026-6600.html",null,null,null,[35000]],
 ["2026-11-10","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-10-11-2026-6602.html",null,null,null,[35000]],
 ["2026-11-11","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-nong-san-gia-ca-ngay-11-11-2026-6603.html",null,null,null,[35000]],
 ["2026-11-12","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-12-11-2026-6608.html",null,null,null,[35000]],
 ["2026-11-13","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-11-13-2026-6612.html",null,null,null,[35000]],
 ["2026-11-16","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-16-11-2026-6615.html",null,null,null,[30000]],
 ["2026-11-17","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-17-11-2026-6617.html",null,null,null,[30000]],
 ["2026-11-19","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-19-11-2026-6630.html",null,null,null,[32000]],
 ["2026-11-20","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-20-11-2026-6633.html",null,null,null,[32000]],
 ["2026-11-23","https://socongthuong.daklak.gov.vn/vi/news/thong-tin-gia-ca-thi-truong/bang-gia-nong-san-ngay-23-11-2026-6637.html",null,null,null,[32000]]
];
[
 [
  "Sầu riêng Ri6 loại A · Đồng Nai · khoảng giá công bố",
  0,
  "range"
 ],
 [
  "Sầu riêng Ri6 loại A · Đồng Nai · mức giá đơn công bố",
  0,
  "point"
 ],
 [
  "Sầu riêng Ri6 loại B · Đồng Nai · khoảng giá công bố",
  1,
  "range"
 ],
 [
  "Sầu riêng Ri6 loại B · Đồng Nai · mức giá đơn công bố",
  1,
  "point"
 ],
 [
  "Sầu riêng Ri6 loại C · Đồng Nai · khoảng giá công bố",
  2,
  "range"
 ],
 [
  "Sầu riêng Ri6 loại C · ĐBSCL · khoảng giá công bố",
  3,
  "range"
 ],
 [
  "Sầu riêng Ri6 loại C · ĐBSCL · mức giá đơn công bố",
  3,
  "point"
 ]
].forEach(([name,column,type])=>{
 const matches=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(matches.length,1);
 const [s]=matches;
 assert.equal(s.productKey,'durian');
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.valueType,type);
 const expected=ri6ByGrade.filter(r=>r[column+2]?.length===(type==='range'?2:1)).map(r=>[r[0],r[1],...r[column+2]]);
 assert.equal(s.observations.length,expected.length);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.sourceUrl,...(type==='range'?[o.low,o.high]:[o.value])]),expected);
});
const localRi6=['Đồng Tháp','TP. Cần Thơ'].map(place=>{
 const s=market.officialAgriHistory.find(x=>x.name==='Sầu riêng Ri 6 loại đẹp · '+place+' · ước tính tuần theo bản tin');
 assert.equal(s.productKey,'durian');
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 const points=officialValid(s);
 for(const o of points){
  assert.ok(o.periodLabel.includes('ước tính tuần'));
  assert.ok(o.evidenceLocator.includes('dòng '+place+','));
  assert.ok(o.sourceUrl.endsWith('#page=7'));
 }
 return points;
});
assert.deepEqual(Array.from(localRi6[0],(o,i)=>[o.date,o.value,localRi6[1][i].value]),[
 ["2026-01-05",61667,63000],
 ["2026-01-12",60333,62500],
 ["2026-01-26",59333,64000],
 ["2026-02-02",69000,64000],
 ["2026-02-24",74333,65000],
 ["2026-03-09",86000,70667],
 ["2026-03-16",95667,70000],
 ["2026-03-23",94000,70000],
 ["2026-03-30",87667,73000],
 ["2026-04-06",90333,78333],
 ["2026-04-13",79667,74000],
 ["2026-04-20",79333,75000],
 ["2026-04-28",76667,77000],
 ["2026-05-04",49000,65333],
 ["2026-05-11",50000,67333],
 ["2026-05-18",52000,51000],
 ["2026-05-25",48667,48667],
 ["2026-06-01",48000,50000],
 ["2026-06-08",46000,51667],
 ["2026-06-15",44333,50000]
]);
assert.equal(localRi6[1].length,localRi6[0].length);
const regionalRi6=market.officialAgriHistory.find(s=>s.name==='Sầu riêng Ri 6 loại đẹp · ĐBSCL · bình quân tuần (mốc bản tin)');
for(const points of localRi6)for(const o of points){
 const report=regionalRi6.observations.find(r=>r.date===o.date);
 assert.equal(o.sourceUrl,report.sourceUrl.split('#')[0]+'#page=7');
}
const marketFruitBulletins=market.officialAgriHistory.filter(s=>s.name.endsWith('bình quân tuần (mốc bản tin)'));
assert.deepEqual(marketFruitBulletins.map(s=>[s.productKey,s.observations.length]),[['mango',21],['watermelon',23],['vegetables',25],['durian',23],['dragonfruit',23]]);
for(const [key,first,last] of [['watermelon',9722,8833],['vegetables',11000,9500],['durian',62333,56500],['dragonfruit',19000,14500]]){const s=marketFruitBulletins.find(x=>x.productKey===key);assert.equal(s.observations[0].value,first);assert.equal(s.observations.at(-1).value,last);assert.ok(s.observations.every(o=>o.periodLabel.includes('Bản tin tuần')));}
for(const [key,value] of [['watermelon',8750],['durian',54833],['dragonfruit',14000]])assert.ok(market.officialAgriHistory.some(s=>s.productKey===key&&s.frequency==='weekly'&&s.observations.some(o=>o.date==='2026-10-09'&&o.periodStart==='2026-10-05'&&o.value===value)));
const canThoBulletins=market.officialAgriHistory.filter(s=>s.sourceName==='Báo Cần Thơ · giá tham khảo theo bản tin');
const canThoUrls=[
  "https://baocantho.com.vn/dao-quanh-thi-truong-ngay-29-5-a205791.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-ngay-24-6-a207938.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-17-07-2026--a209902.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-a213240.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-ngay-19-9-a215738.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-a219043.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-20-6-2026--a207619.html",
  "https://baocantho.com.vn/dao-quanh-thi-truong-ngay-5-9-a214407.html"
];
const canThoExpected=[["Dừa khô · ĐBSCL · thương lái tự thu hoạch","đồng/chục 12 trái",[["2026-05-29",35000,45000,0],["2026-06-24",40000,45000,1],["2026-07-17",20000,30000,2],["2026-08-22",25000,40000,3],["2026-09-19",50000,60000,4]]],["Dừa khô · ĐBSCL · thu hoạch sẵn","đồng/chục 12 trái",[["2026-05-29",50000,55000,0],["2026-06-24",50000,55000,1],["2026-07-17",35000,45000,2],["2026-08-22",50000,60000,3]]],["Dừa khô · ĐBSCL · thu hoạch sẵn đạt chuẩn xuất khẩu","đồng/chục 12 trái",[["2026-09-19",65000,70000,4],["2026-10-24",75000,80000,5]]],["Măng cụt · ĐBSCL · bán cho thương lái và vựa, không nêu hạng","đồng/kg",[["2026-06-20",22000,30000,6],["2026-09-05",35000,40000,7]]]];
assert.equal(canThoBulletins.length,canThoExpected.length);
for(const [name,unit,rows] of canThoExpected){
 const s=canThoBulletins.find(r=>r.name===name);
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,unit);
 assert.equal(s.valueType,'range');
 assert.deepEqual(officialValid(s).map(o=>[o.date,o.low,o.high,canThoUrls.indexOf(o.sourceUrl)]),rows);
 const o=s.observations[0];
 assert.equal(officialValid({...s,observations:[{...o,sourceUrl:o.sourceUrl.replace('.vn/','.vn.invalid/')}]}).length,0);
}
const localizedFruit=market.officialAgriHistory.filter(s=>['Báo Vĩnh Long và VOV · giá tham khảo theo bản tin','Báo Đồng Tháp và VOV · giá tham khảo theo bản tin','TTXVN và VOV · giá tham khảo theo bản tin','Báo Vĩnh Long · dẫn Sở Nông nghiệp và Môi trường','Đài Tiếng nói Việt Nam · giá tham khảo theo bản tin','Báo Công Thương · giá tham khảo theo bản tin','Báo Công Thương và Báo Cần Thơ · giá tham khảo theo bản tin'].includes(s.sourceName));
assert.deepEqual(localizedFruit.map(s=>[s.productKey,s.observations.length]),[['sweetpotato',2],['sweetpotato',2],['sweetpotato',1],['sweetpotato',1],['jackfruit',3],['jackfruit',3],['jackfruit',2],['jackfruit',2],['chili',2],['mangosteen',1],['coconut',4],['coconut',2]]);
for(const s of localizedFruit){assert.equal(officialValid(s).length,s.observations.length);assert.equal(officialValid({...s,observations:[{...s.observations[0],sourceUrl:s.observations[0].sourceUrl.replace(/^(https:\/\/[^/]+)/,'$1.evil.example')}]}).length,0);}
assert.deepEqual(localizedFruit[0].observations.map(o=>o.value),[500000,300000]);assert.deepEqual(localizedFruit[4].observations.map(o=>[o.low,o.high]),[[5000,7000],[25000,30000],[25000,30000]]);
assert.deepEqual(localizedFruit[4].observations.map(o=>o.date),['2026-03-28','2026-11-09','2026-11-11']);
assert.equal(localizedFruit[4].observations[1].sourceUrl,'https://baodongthap.vn/gia-mit-giam-manh-a247041.html');
const earlyThai=localizedFruit[5].observations;
assert.equal(earlyThai[1].sourceUrl,'https://vov.vn/thuong-tru-nhap/dong-thap-trai-mit-tang-gia-ky-luc-nha-vuon-phan-khoi-post1339703.vov');
assert.deepEqual([earlyThai[1].date,earlyThai[1].low,earlyThai[1].high],['2026-10-09',40000,40000]);
assert.match(earlyThai[1].periodLabel,/khoảng 40\.000/);
assert.match(earlyThai[2].periodLabel,/Khoảng tháng 10/);
const newsAgri=market.officialAgriHistory.filter(s=>s.sourceName==='Báo Quân đội nhân dân · bản tin nông sản');
assert.deepEqual(newsAgri.map(s=>s.productKey),['coffee','pepper']);
const newsCounts={coffee:339,pepper:335};
for(const s of newsAgri){
 assert.equal(new Set(s.observations.map(o=>o.date)).size,s.observations.length);
 assert.equal(new Set(s.observations.map(o=>o.sourceUrl)).size,s.observations.length);
 assert.equal(s.unit,'đồng/kg');assert.equal(s.frequency,'bulletin');assert.equal(s.observations.length,newsCounts[s.productKey]);
 assert.equal(new Set(s.observations.map(o=>o.date.slice(0,7))).size,12);
 assert.equal(s.observations[0].date,'2026-01-01');assert.equal(s.observations.at(-1).date,'2026-12-30');
 assert.ok(s.observations.every(o=>(o.sourceUrl.startsWith('https://www.qdnd.vn/kinh-te/tin-tuc/')||(o.date==='2026-09-27'&&o.sourceUrl==='https://www.qdnd.vn/quoc-te/doi-song/ban-tin-nong-san-hom-nay-27-9-gia-ca-phe-tang-nhe-ho-tieu-on-dinh-1058502'))&&o.evidenceLocator.includes('không xác nhận ngày giao dịch')));
 assert.equal(officialValid({...s,observations:[{...s.observations[0],sourceUrl:'https://www.qdnd.vn.evil.example/kinh-te/tin-tuc/x'}]}).length,0);
 assert.equal(officialValid({...s,observations:[{...s.observations[0],sourceUrl:'https://www.qdnd.vn/quang-cao/x'}]}).length,0);
 assert.equal(officialValid(s,'2026-12-29').length,newsCounts[s.productKey]-1);
}
assert.deepEqual(newsAgri.map(s=>[s.observations[0].value,s.observations.at(-1).value]),[[98700,74600],[151500,133500]]);
const coffeeWeekly=market.officialAgriHistory.find(s=>s.productKey==='coffee'&&s.frequency==='weekly');
assert.equal(coffeeWeekly.observations.length,27);
assert.equal(coffeeWeekly.observations[0].date,'2026-01-02');
assert.ok(coffeeWeekly.observations.some(o=>o.date==='2026-09-18'&&o.value===94513));
assert.ok(coffeeWeekly.observations.some(o=>o.date==='2026-10-23'&&o.value===92093));
const retailFood=market.officialAgriHistory.filter(s=>s.name.includes('khoảng giá khảo sát bán lẻ')||s.name.includes('nguyên liệu thức ăn chăn nuôi · bình quân kỳ tháng')||s.name.includes('Thanh Hóa · giá khảo sát chợ/siêu thị'));
assert.deepEqual(retailFood.map(s=>[s.productKey,s.observations.length]),[['vegetables',11],['vegetables',10],['vegetables',5],['soy',3],['watermelon',3],['fruit-retail',2],['corn',6],['corn',3],['soy',12]]);
for(const [name,date,low,high,url] of [
 [
  "Cà chua · Hà Nội · khoảng giá khảo sát bán lẻ",
  "2026-08-11",
  20000,
  25000,
  "https://khuyennonghanoi.gov.vn/vi/bai-viet/danh-gia-thi-truong-so-16"
 ],
 [
  "Dưa chuột · Hà Nội · khoảng giá khảo sát bán lẻ",
  "2026-08-11",
  15000,
  25000,
  "https://khuyennonghanoi.gov.vn/vi/bai-viet/danh-gia-thi-truong-so-16"
 ],
 [
  "Cà chua · Hà Nội · khoảng giá khảo sát bán lẻ",
  "2026-10-30",
  25000,
  30000,
  "https://khuyennonghanoi.gov.vn/vi/bai-viet/tong-hop-thong-tin-thi-truong-so-24"
 ],
 [
  "Khoai tây · Hà Nội · khoảng giá khảo sát bán lẻ",
  "2026-10-30",
  15000,
  22000,
  "https://khuyennonghanoi.gov.vn/vi/bai-viet/tong-hop-thong-tin-thi-truong-so-24"
 ]
]){
 const s=retailFood.find(s=>s.name===name);
 assert.deepEqual([s.unit,s.frequency,s.valueType],['đồng/kg','bulletin','range']);
 assert.deepEqual(Array.from(officialValid(s)).filter(o=>o.date===date).map(o=>[o.low,o.high,o.sourceUrl]),[[low,high,url]]);
}
for(const s of retailFood)assert.equal(officialValid(s).length,s.observations.length);
assert.deepEqual([retailFood[0].observations.at(-1).low,retailFood[0].observations.at(-1).high],[20000,22000]);
assert.deepEqual([retailFood[3].observations[0].low,retailFood[3].observations[0].high],[25000,40000]);
assert.equal(retailFood[6].observations.find(o=>o.date==='2026-07-31').value,11000);
const cornByEar=market.officialAgriHistory.find(s=>s.name==='Ngô ngọt · Hạc Thành · bán lẻ theo bắp');
for(const [series,unit,start,values] of [
 [retailFood[7],'đồng/kg',1,[90000,89500,79750]],
 [retailFood[8],'đồng/kg',1,[33333,49165,34500,34500,34500,34500,34500,34500,34500,34950,34950,34950]],
 [cornByEar,'đồng/bắp',4,[8975,8450,8700,9450,9750,9750,9450,9700,9450]]
]){
 assert.equal(series.unit,unit);
 assert.equal(series.frequency,'monthly');
 assert.equal(series.observations.length,values.length);
 const valid=officialValid(series,'2026-12-31');
 assert.equal(valid.length,values.length);
 values.forEach((value,i)=>{
  const month=start+i;
  assert.equal(valid[i].date,new Date(Date.UTC(2026,month,0)).toISOString().slice(0,10));
  assert.equal(valid[i].value,value);
  assert.ok(valid[i].sourceUrl.endsWith('/tin-van-dien-bien-thi-truong-cac-mat-hang-nong-lam-thuy-san-trong-tinh-thang-'+month+'-2026/'));
 });
}
assert.equal(addedCommodity[10].observations[1].low,9000);
assert.deepEqual(localizedFruit[6].observations.map(o=>[o.low,o.high]),[[6000,7000],[10000,10000]]);
assert.deepEqual(localizedFruit[7].observations.map(o=>o.value),[5000,5000]);
assert.deepEqual(localizedFruit[10].observations.map(o=>[o.low,o.high]),[[60000,60000],[40000,40000],[40000,45000],[20000,25000]]);
assert.deepEqual(localizedFruit[8].observations.map(o=>o.date),['2026-07-14','2026-08-31']);
for(const s of retailFood.slice(-3))assert.equal(officialValid({...s,observations:[{...s.observations[0],sourceUrl:s.observations[0].sourceUrl.replace('.gov.vn/','.gov.vn.evil.example/')}]}).length,0);
assert.deepEqual(market.officialAgriHistory.find(s=>s.name.startsWith('Lợn hơi · Cần Thơ')).observations.map(o=>[o.date,o.low,o.high]),[['2026-02-28',73000,79000],['2026-07-31',58000,65000],['2026-09-30',57000,63000],['2026-10-31',56000,59000]]);
const materialChecks=[['steel','Thép Tây Đô cuộn D6','2026-07-31',14310],['cement','Xi măng Tây Đô PCB40','2026-10-31',79000],['steel','Thép Tây Đô cuộn D6','2026-11-30',14310],['cement','Xi măng Tây Đô PCB40','2026-11-30',79000],['stone','Đá 1x2','2026-09-30',493182],['sand','Cát vàng','2026-03-31',300000],['brick','Gạch xây · An Giang','2026-08-31',2041],['fertilizer','Urê Cà Mau','2026-08-31',14271]];
for(const [key,name,date,value] of materialChecks)assert.ok(market.officialAgriHistory.some(s=>s.productKey===key&&s.name.startsWith(name)&&s.observations.some(o=>o.date===date&&o.value===value)),name);
assert.ok(market.officialAgriHistory.some(s=>s.productKey==='fertilizer'&&s.name.startsWith('Kali · Hà Nội')&&s.observations.some(o=>o.date==='2026-12-21'&&o.low===12000&&o.high===13000)));
const materialSample=market.officialAgriHistory.find(s=>s.name.startsWith('Thép Tây Đô cuộn D6'));
assert.equal(materialSample.frequency,'monthly');
assert.equal(materialSample.unit,'đồng/kg');
assert.equal(new Set(materialSample.observations.map(o=>o.sourceUrl.split('#')[0])).size,12);
assert.deepEqual(materialSample.observations.map(o=>o.value),[13360,13760,13760,14810,14810,14810,14310,14310,14310,14310,14310,14310]);
for(const [key,value,unit] of [['steel',14310,'đồng/kg'],['cement',80000,'đồng/bao 50 kg']]){
 const s=market.officialAgriHistory.find(s=>s.productKey===key&&s.name.includes('Tây Đô'));
 assert.equal(s.unit,unit);
 const row=officialValid(s).find(o=>o.date==='2026-12-31');
 assert.equal(row.value,value);
 assert.equal(row.sourceUrl,'https://cdn.thuvienphapluat.vn/uploads/tvpldatanew/phap-luat/tramydangtran/2026-12-26/PL-CV-11799.pdf#page=1');
 assert.equal(officialValid({...s,observations:[{...row,sourceUrl:row.sourceUrl.replace('11799','11798')}]}).length,0);
}
materialSample.observations.forEach((o,i)=>{
 assert.equal(o.date,new Date(Date.UTC(2026,i+1,0)).toISOString().slice(0,10));
 if(i<6){
  assert.ok(o.sourceUrl.endsWith('#page='+[16,16,15,18,18,18][i]));
  assert.ok(o.evidenceLocator.includes('STT '+[203,203,198,233,233,233][i]+', cột [5]'));
 }
});
assert.equal(officialValid(materialSample,'2026-06-30').length,6);
assert.equal(officialValid({...materialSample,observations:[{...materialSample.observations[0],sourceUrl:'https://kinhtexaydung.gov.vn.evil.example/a'}]}).length,0);
const sampleRange=market.officialAgriHistory.find(s=>s.name.startsWith('Heo hơi · Đồng Nai'));
assert.deepEqual(sampleRange.observations.map(o=>[o.low,o.high]),[[70000,72000],[65000,69000],[69000,70000],[68000,69000],[63000,67000],[60000,62000],[57000,60000],[57000,58000],[56000,57000],[54500,55500]]);
const good=sampleRange.observations[0],bad=[{...good,low:good.high+1},{...good,date:'2026-12-31'},{...good,date:'2026-02-30'},{...good,sourceUrl:'https://stc.dongnai.gov.vn.evil.example/x'},{...good,value:57500},{...good,low:null}];
assert.equal(officialValid({...sampleRange,observations:[good,...bad]},'2026-12-30').length,1);
assert.ok(market.officialAgriHistory.some(s=>s.name.startsWith('Lúa IR50404 khô')&&s.frequency==='weekly'&&s.observations.some(o=>o.date==='2026-12-18'&&o.value===7360)));
assert.ok(market.officialAgriHistory.some(s=>s.name.includes('tôm sú 20 con/kg')&&s.observations.some(o=>o.date==='2026-12-10'&&o.value===300000&&o.datePrecision==='period_chart_anchor')));
assert.ok(js.includes("official.dataset.agriKey=item.officialKey||item.agriKey||''"));

// Verified additional 2026 observations: latest bulletin, quarterly and actual survey dates.
for(const [name,values] of [
 ['Bí đao · ĐBSCL · bình quân thu mua quý',[13789,13600,13143]],
 ['Chuối sim · ĐBSCL · bình quân thu mua quý',[10000,10167,10625]],
 ['Dưa hấu · ĐBSCL · bình quân thu mua quý',[10993,9853,9981]],
 ['Mít ruột đỏ · ĐBSCL · bình quân thu mua quý',[32714,33500,16900]],
 ['Sầu riêng Ri6 loại xô · ĐBSCL · bình quân thu mua quý',[56292,66063,34253]]
]){
 const series=market.officialAgriHistory.find(s=>s.name===name);
 assert.equal(series.frequency,'quarterly'); assert.equal(series.unit,'đồng/kg');
 assert.deepEqual(series.observations.map(o=>o.date),['2026-03-31','2026-06-30','2026-09-30']);
 assert.deepEqual(series.observations.map(o=>o.value),values);
 assert.ok(series.observations.every(o=>o.periodStart&&o.periodLabel&&o.evidenceLocator&&o.sourceUrl.startsWith('https://thitruongnongsan.gov.vn/')));
}
for(const [day,value] of [['2026-10-30',88553],['2026-11-06',84280],['2026-12-04',73573]])assert.ok(coffeeWeekly.observations.some(o=>o.date===day&&o.value===value));
const cm=market.officialAgriHistory.filter(s=>s.sourceName==='Thương mại biên giới miền núi · dẫn Nông nghiệp Cà Mau');
assert.deepEqual(cm.map(s=>[s.productKey,s.observations.length]),[['vegetables',2],['watermelon',2],['banana',2],['shrimp',6],['shrimp',6]]);
for(const s of cm){
 assert.equal(officialValid(s).length,s.observations.length);
 const sample=s.observations[0];
 for(const sourceUrl of [sample.sourceUrl.replace('.gov.vn/','.gov.vn.evil.example/'),sample.sourceUrl.replace('/gia-hang-hoa/','/quang-cao/'),sample.sourceUrl+'/other'])assert.equal(officialValid({...s,observations:[{...sample,sourceUrl}]}).length,0);
 assert.ok(s.observations.every(o=>o.low<=o.high&&o.low>0&&o.value===undefined));
}
assert.deepEqual(cm[3].observations.map(o=>[o.low,o.high]),[[180000,185000],[176000,181000],[169000,174000],[169000,174000],[176000,181000],[176000,181000]]);
assert.deepEqual(cm[4].observations.map(o=>[o.low,o.high]),[[151000,156000],[147000,152000],[141000,146000],[141000,146000],[147000,152000],[147000,152000]]);
for(const s of [...addedCommodity.slice(0,4),cropSeries[0],cropSeries[2]])assert.equal(s.observations.at(-1).date,'2026-12-30');
assert.equal(marketFruitBulletins.find(s=>s.productKey==='vegetables').observations.at(-1).value,9500);

const ytd=vm.runInNewContext(agriHistoryCode+"\nagriHistoryPoints({observations:[{date:'2025-12-31',low:1,high:2,sourceUrl:'https://banggianongsan.com/'},{date:'2026-12-28',low:10,high:12,sourceUrl:'https://banggianongsan.com/'}]},'2026-12-29',true)",{goldDayOffset:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)});
assert.equal(ytd.points[0].date,'2026-01-01');assert.equal(ytd.points.at(-1).date,'2026-12-29');assert.equal(ytd.rows.length,1);assert.equal(ytd.points.at(-1).row,null);
assert.ok(html.includes('id="domesticBenchmarkHistory"')&&html.includes('id="domesticOfficialHistory"'));
console.log('Commodity YTD monthly sources, separate domestic observations and null gaps PASS');

// Additional reviewed 2026 bulletins and exact monthly values in the annual narrative.
for(const [name,days] of [
 ['Mủ nước cao su · Bình Long · tại nhà máy',[['2026-03-18',432],['2026-05-25',505],['2026-07-06',545],['2026-11-30',540]]],
 ['Hạt điều tươi · Bình Phước · mức giá công bố',[['2026-03-18',28900],['2026-08-28',29200]]],
 ['Cà phê nhân xô · Đắk Lắk · giá bình quân tại mốc bản tin',[['2026-06-26',89400],['2026-11-30',72700]]],
 ['Hồ tiêu · Đắk Lắk · giá thu mua tại mốc bản tin',[['2026-03-30',140500],['2026-11-30',126000]]],
 ['Thanh long ruột trắng · ĐBSCL · bình quân tháng',[['2026-02-28',22400],['2026-07-31',13000],['2026-11-30',16500]]],
 ['Sầu riêng Ri6 loại đẹp · ĐBSCL · bình quân thu mua tháng',[['2026-03-31',88000],['2026-08-31',43300]]],
 ['Chuối già · ĐBSCL · bình quân thu mua tháng',[['2026-09-30',5000],['2026-10-31',5000],['2026-11-30',5000]]],
 ['Dưa leo · ĐBSCL · bình quân thu mua tháng',[['2026-03-31',8700],['2026-10-31',10900]]]
]){const s=market.officialAgriHistory.find(x=>x.name===name);assert.ok(s,name);for(const [date,value] of days)assert.ok(s.observations.some(o=>o.date===date&&o.value===value),name+' '+date);}
for(const name of ['Sầu riêng Ri6 loại đẹp · ĐBSCL · bình quân thu mua tháng','Chuối già · ĐBSCL · bình quân thu mua tháng','Dưa leo · ĐBSCL · bình quân thu mua tháng']){const s=market.officialAgriHistory.find(s=>s.name===name);assert.equal(s.frequency,'monthly');assert.equal(s.unit,'đồng/kg');assert.ok(s.observations.every(o=>o.date<'2026-12-01'&&o.periodStart===o.date.slice(0,7)+'-01'&&o.evidenceLocator.includes('không đọc xấp xỉ')));}

for(const [key,name,day,expected] of [
 ['rubber','Mủ nước cao su','2026-07-01',[545]],
 ['cashew','Hạt điều tươi · Bình Phước · mức','2026-08-25',[29200]],
 ['cashew','Hạt điều tươi · Bình Phước · khoảng','2026-09-11',[30000,35000]],
 ['durian','Sầu riêng Ri6 loại B · ĐBSCL · mức','2026-09-28',[38000]],
 ['durian','Sầu riêng Ri6 loại A · ĐBSCL · khoảng','2026-09-28',[53000,62000]],
 ['rubber','Mủ nước cao su','2026-06-04',[505]],
 ['cashew','Hạt điều tươi · Bình Phước · mức','2026-09-03',[29200]],
 ['cashew','Hạt điều tươi · Bình Phước · khoảng','2026-09-08',[30000,35000]],
 ['cacao','Hạt ca cao xô','2026-06-26',[57240,62010]],
 ['durian','Sầu riêng Ri6 loại A · ĐBSCL · khoảng','2026-12-24',[83000,85000]],
 ['avocado','Bơ Booth','2026-12-24',[25000,45000]],
 ['honey','Mật ong hoa nhãn','2026-02-04',[260000,360000]]
]){
 const s=market.officialAgriHistory.find(s=>s.productKey===key&&s.name.startsWith(name));
 const o=s.observations.find(o=>o.date===day);
 assert.deepEqual(o.value==null?[o.low,o.high]:[o.value],expected);
}
assert.ok(!cropSeries[3].observations.some(o=>o.date==='2026-07-17'),'Conflicting cacao ranges must stay out');

for(const [day,coffee,pepper] of [['09',94800,150500],['23',97700,151000],['25',93400,151000],['26',96000,149000]]){
 const date='2026-02-'+day;
 for(const [s,value] of [[cropSeries[0],432],[cropSeries[1],28500],[addedCommodity[2],coffee],[addedCommodity[3],pepper]]){
  const matches=s.observations.filter(o=>o.date===date);
  assert.equal(matches.length,1);
  assert.equal(matches[0].value,value);
  assert.ok(matches[0].sourceUrl.includes('-'+day+'-02-2026-'));
 }
}

const rollover=vm.runInNewContext(agriHistoryCode+"\nagriHistoryPoints(series,'2027-01-01',true)",{
 series:{observations:[{date:'2026-12-28',low:10,high:12,sourceUrl:'https://banggianongsan.com/'}]},
 goldDayOffset:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
});
assert.equal(rollover.points.length,366);
assert.equal(rollover.rows.length,1);
assert.equal(rollover.points.at(-1).row,null);
const timeline=vm.runInNewContext(js.slice(js.indexOf('  function benchmarkTimeline('),js.indexOf('  function renderBenchmarkHistory('))+"\nbenchmarkTimeline(row,'2027-01-01')",{
 row:{observations:['2025-12-31','2026-12-01','2027-01-02'].map(date=>({date,value:10}))}
});
assert.equal(timeline.months.length,13);
assert.equal(timeline.months.at(-1),'2027-01');
assert.equal(timeline.obs.length,1);
assert.equal(timeline.obs[0].date,'2026-12-01');
for(const s of market.officialAgriHistory.filter(s=>s.name.includes('Báo Quân đội nhân dân'))){
 assert.equal(officialValid(s,'2027-01-01').length,newsCounts[s.productKey]);
 assert.equal(s.observations.find(o=>o.date==='2026-12-28').value,s.name.startsWith('Cà phê')?75000:133000);
}

assert.equal(coffeeWeekly.unit,'đồng/kg');
assert.equal(coffeeWeekly.frequency,'weekly');
for(const [week,start,date,value,url] of [
 [3,"2026-01-12","2026-01-16",98113,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2003_2026.pdf#page=8"],
 [9,null,"2026-03-06",95753,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2009_2026.pdf#page=8"],
 [11,"2026-03-16","2026-03-20",91693,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2011_2026.pdf#page=8"],
 [19,"2026-05-11","2026-05-15",87833,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2019_2026.pdf#page=8"],
 [20,"2026-05-18","2026-05-22",86153,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2020_2026.pdf#page=8"],
 [21,null,"2026-05-29",88073,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2021_2026.pdf#page=8"],
 [24,"2026-06-15","2026-06-19",89353,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Ca%20phe/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20C%C3%A0%20ph%C3%AA%20s%E1%BB%91%2024_2026.pdf#page=8"]
]){
 const matches=officialValid(coffeeWeekly).filter(o=>o.date===date);
 assert.equal(matches.length,1);
 const [o]=matches;
 assert.equal(o.periodStart,start??undefined);
 assert.equal(o.value,value);
 assert.equal(o.sourceUrl,url);
 assert.ok(o.periodLabel.startsWith('Tuần '+week+' ·'));
}
const dryRiceWeeks=[
 [1,"01-02","2025-12-29","https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2001_2026.pdf#page=4",7700,6700,7133],
 [3,"01-16",null,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2003_2026.pdf#page=4",7800,6800,7233],
 [4,"01-23",null,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2004_2026.pdf#page=4",7800,6820,7267],
 [5,"01-30",null,"https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2005_2026.pdf#page=4",7900,6820,7233],
 [7,"02-20",null,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2007_2026.pdf#page=4",8050,6960,7267],
 [9,"03-06",null,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2009_2026.pdf#page=4",7350,6920,7500],
 [11,"03-20",null,"https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2011_2026.pdf#page=4",7300,6520,6700],
 [15,"04-17","04-13","https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2015_2026.pdf#page=4",6900,6480,6733],
 [18,"05-08","05-04","https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2018_2026.pdf#page=4",7200,6700,7133],
 [21,"05-29","05-25","https://thitruongnongsan.gov.vn/images/2013/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2021_2026.pdf#page=4",7200,6720,7100],
 [22,"06-05","06-01","https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2022_2026.pdf#page=4",7200,6720,7067],
 [24,"06-19","06-15","https://thitruongnongsan.gov.vn/images/2013/DANGNHAP/VnSAT_Lua%20gao/2026/Tu%E1%BA%A7n/B%C3%A1o%20c%C3%A1o%20L%C3%BAa%20g%E1%BA%A1o%20s%E1%BB%91%2024_2026.pdf#page=4",7400,6720,7133]
];
for(const [i,kind] of ['Jasmine','IR50404','OM6976'].entries()){
 const series=market.officialAgriHistory.find(s=>s.name==='Lúa '+kind+' khô · ĐBSCL · bình quân tuần');
 assert.equal(series.unit,'đồng/kg');
 assert.equal(series.frequency,'weekly');
 const points=officialValid(series);
 for(const [week,end,start,url,...values] of dryRiceWeeks){
  const found=points.filter(o=>o.date==='2026-'+end);
  assert.equal(found.length,1);
  const [o]=found;
  assert.equal(o.value,values[i]);
  assert.equal(o.sourceUrl,url);
  assert.equal(o.periodStart,week===1?start:start?'2026-'+start:undefined);
  assert.ok(o.periodLabel.startsWith('Tuần '+week+' ·'));
 }
}
const riceCards=['Jasmine','IR50404','OM9764'].map(variety=>market.officialAgriHistory.find(s=>s.name==='Lúa '+variety+' khô · ĐBSCL · bình quân tuần'));
for(const [date,week,prices] of [
 ['2026-01-05',1,{durian:62333,dragonfruit:19000}],
 ['2026-02-02',5,{mango:25667,dragonfruit:24000}],
 ['2026-04-13',14,{durian:76833,dragonfruit:13500}]
]){
 for(const [key,value] of Object.entries(prices)){
  const s=marketFruitBulletins.find(s=>s.productKey===key);
  assert.equal(s.unit,'đồng/kg');
  assert.equal(s.frequency,'bulletin');
  const o=officialValid(s,date).find(o=>o.date===date);
  assert.equal(o.value,value);
  assert.ok(o.periodLabel.startsWith('Bản tin tuần '+week+' · '));
  assert.ok(decodeURIComponent(o.sourceUrl).endsWith('Báo cáo Rau quả số '+String(week).padStart(2,'0')+'_2026'+(week===1?'(1)':'')+'.pdf#page=4'));
 }
}
const fruitCards=['watermelon','vegetables','durian','dragonfruit'].map(key=>marketFruitBulletins.find(s=>s.productKey===key));
for(const [series,date,week,values] of [
 [riceCards,'2026-09-28',37,[7500,6820,7267]],
 [riceCards,'2026-11-13',44,[7300,6960,7600]],
 [riceCards,'2026-11-27',46,[7300,7340,7967]],
 [riceCards,'2026-12-11',48,[7500,7320,8100]],
 [fruitCards,'2026-09-28',37,[8633,9500,45417,12500]],
 [fruitCards,'2026-10-19',40,[8833,12500,56500,14500]],
]){
 series.forEach((s,i)=>{
  const rows=officialValid(s).filter(o=>o.date===date);
  assert.equal(rows.length,1);
  const row=s.observations.find(o=>o.date===date);
  assert.equal(row.value,values[i]);
  assert.equal(s.unit,'đồng/kg');
  assert.ok(row.periodLabel.includes(String(week)));
  assert.ok(row.sourceUrl.endsWith('.pdf#page=4'));
 });
}

for(const [day,coffee,pepper] of [
 ["10-22",91800,138500],
 ["10-24",90800,140000],
 ["10-25",89500,140000],
 ["10-28",88800,140000],
 ["10-29",89000,140000],
 ["10-30",88300,140000],
 ["11-12",84300,138000],
 ["11-14",83000,138000],
 ["11-20",74800,133000],
 ["11-27",69700,130000],
 ["12-14",69800,131500],
 ["12-26",75000,132500],
 ["01-03",98500,151500],
 ["01-04",98500,151500],
 ["01-06",98500,151000],
 ["01-07",98000,152500],
 ["01-08",99000,152500],
 ["01-09",98000,152500],
 ["01-10",97300,152500],
 ["01-11",null,null],
 ["01-12",null,152500],
 ["01-13",null,null],
 ["01-14",97500,152000],
 ["01-15",98400,152000],
 ["01-16",98500,151000],
 ["01-17",99000,148500],
 ["01-18",99000,148500],
 ["01-19",99000,148500],
 ["01-20",99000,148500],
 ["01-21",99600,148500],
 ["01-22",98200,148500],
 ["01-24",null,150000],
 ["01-25",null,150000],
 ["01-26",101000,null],
 ["01-27",101000,150000],
 ["01-28",101600,null],
 ["01-29",102300,152000],
 ["01-30",101300,152000],
 ["01-31",101800,152000],
 ["02-03",101000,152000],
 ["02-04",null,152000],
 ["02-05",95500,151000],
 ["02-06",94700,151000],
 ["02-07",95800,150500],
 ["02-08",94800,150500],
 ["02-09",94800,150500],
 ["02-10",95800,150500],
 ["02-12",null,null],
 ["02-13",95500,150500],
 ["02-14",97500,150500],
 ["02-15",97500,150500],
 ["02-16",null,150500],
 ["02-18",97700,151000],
 ["02-20",null,151000],
 ["02-21",97700,151000],
 ["02-22",97700,151000],
 ["02-23",null,151000],
 ["02-24",93700,151000],
 ["02-25",93400,152000],
 ["02-26",null,151000],
 ["02-27",97000,null],
 ["02-28",96000,148000],
 ["03-01",96000,148000],
 ["03-02",96000,148000],
 ["03-04",96200,146000],
 ["03-06",96000,146000],
 ["03-07",96000,146000],
 ["03-08",96500,146000],
 ["03-09",96500,null],
 ["03-10",96500,146500],
 ["03-12",95700,146500],
 ["03-13",92700,144000],
 ["03-15",90500,144500],
 ["03-16",90500,144500],
 ["03-17",90300,144500],
 ["03-18",90500,143000],
 ["03-19",92000,143000],
 ["03-20",92500,138000],
 ["03-21",93500,136000],
 ["03-22",93500,136000],
 ["03-23",94000,136000],
 ["03-24",94000,136000],
 ["03-25",93500,null],
 ["03-26",94000,139000],
 ["03-27",93200,139000],
 ["03-28",92500,139000],
 ["03-29",92300,141000],
 ["03-30",92300,140500],
 ["03-31",92300,141000],
 ["04-01",87500,141000],
 ["04-05",89200,139000],
 ["04-06",89200,139000],
 ["04-07",89200,139000],
 ["04-09",85200,139500],
 ["04-10",85800,139000],
 ["04-11",85500,139500],
 ["04-12",85700,139500],
 ["04-13",85700,139500],
 ["04-14",86000,139500],
 ["04-15",86500,140000],
 ["04-17",88300,141000],
 ["04-18",87000,141000],
 ["04-19",85000,141000],
 ["04-20",85000,null],
 ["04-21",85300,141000],
 ["04-22",87300,141000],
 ["04-23",86800,142000],
 ["04-24",87800,142000],
 ["04-25",89300,142000],
 ["04-26",88000,142000],
 ["04-27",88000,142000],
 ["04-28",88000,142000],
 ["04-29",87000,null],
 ["04-30",88600,null],
 ["05-01",87600,144000],
 ["05-02",86400,144000],
 ["05-03",null,144000],
 ["05-04",86500,144000],
 ["05-05",85600,144000],
 ["05-07",86000,144000],
 ["05-08",87000,144000],
 ["05-09",87500,144000],
 ["05-11",87100,144000],
 ["05-12",87000,144000],
 ["05-14",87900,144000],
 ["05-15",88900,144000],
 ["05-16",87700,144000],
 ["05-18",87700,144000],
 ["05-19",87000,144000],
 ["05-20",85300,142000],
 ["05-21",86100,142000],
 ["05-22",86000,142000],
 ["05-23",86700,142000],
 ["05-24",null,142000],
 ["05-26",87600,142000],
 ["05-27",87600,142000],
 ["05-28",88500,142000],
 ["05-30",89100,142000],
 ["05-31",87300,142000],
 ["06-01",87300,142000],
 ["06-03",86700,139000],
 ["06-05",86000,139000],
 ["06-06",85900,140000],
 ["06-07",85200,140000],
 ["06-08",85200,140000],
 ["06-09",85100,140000],
 ["06-10",85500,140000],
 ["06-13",87500,140000],
 ["06-14",89500,140500],
 ["06-15",89500,140500],
 ["06-16",89500,140500],
 ["06-17",89300,140500],
 ["06-18",89100,140500],
 ["06-20",89900,140500],
 ["06-22",89200,138000],
 ["06-23",89300,138000],
 ["06-24",89300,139000],
 ["06-25",88700,139000],
 ["06-26",89400,139000],
 ["06-27",null,139000],
 ["06-28",89800,139000],
 ["06-29",89400,139000],
 ["06-30",89900,139000],
 ["07-01",89200,139000],
 ["07-02",90400,139000],
 ["07-03",92000,137000],
 ["07-04",93000,135000],
 ["07-05",92800,135000],
 ["07-06",null,135000],
 ["07-07",92800,135000],
 ["07-08",96700,135000],
 ["07-09",94700,136000],
 ["07-11",98200,140000],
 ["07-13",95200,140000],
 ["07-14",95200,137000],
 ["07-15",96000,140000],
 ["07-17",98400,140000],
 ["07-18",96200,141000],
 ["07-19",96200,140000],
 ["07-20",97700,140000],
 ["07-21",98000,140000],
 ["07-22",98500,140000],
 ["07-23",96600,140000],
 ["07-24",96400,140000],
 ["07-25",94600,140000],
 ["07-26",null,140000],
 ["07-27",95800,140000],
 ["07-28",96000,140000],
 ["07-29",96500,140000],
 ["07-30",98300,141000],
 ["07-31",96500,141000],
 ["08-01",96500,141000],
 ["08-03",96700,140000],
 ["08-04",96500,140000],
 ["08-05",96500,140000],
 ["08-07",98800,140000],
 ["08-08",97300,140000],
 ["08-10",96800,138000],
 ["08-12",97700,138500],
 ["08-13",97300,138000],
 ["08-14",96800,138000],
 ["08-16",94700,138000],
 ["08-17",94700,138000],
 ["08-18",95000,138000],
 ["08-19",96800,138000],
 ["08-20",98300,138000],
 ["08-21",97700,138000],
 ["08-22",97900,138000],
 ["08-23",96200,138000],
 ["08-24",96200,138000],
 ["08-25",96500,138000],
 ["08-26",98800,138000],
 ["08-27",97000,138000],
 ["09-01",95500,136500],
 ["09-05",93700,136500],
 ["09-06",94700,136500],
 ["09-07",94700,136500],
 ["09-08",94700,136500],
 ["09-09",94200,136500],
 ["09-10",95500,140000],
 ["09-11",95500,140000],
 ["09-12",95800,140000],
 ["09-13",95200,140000],
 ["09-16",95400,140000],
 ["09-18",94200,139000],
 ["09-19",93600,139000],
 ["09-20",93600,140000],
 ["09-21",93600,139000],
 ["09-22",93600,139000],
 ["09-23",92800,139000],
 ["09-24",91800,138000],
 ["09-25",92800,138000],
 ["09-26",92500,138000],
 ["09-27",93600,138000],
 ["09-29",93600,138000],
 ["10-01",93600,138500],
 ["10-02",94600,138500],
 ["10-03",93800,138500],
 ["10-04",93800,138500],
 ["10-05",94000,138500],
 ["10-06",94000,138500],
 ["10-08",94200,137500],
 ["10-09",92800,137500],
 ["10-10",91800,137500],
 ["10-12",93000,138500],
 ["10-15",93000,139000],
 ["10-16",93300,139500],
 ["10-17",91800,139500],
 ["10-18",92800,139000],
 ["10-19",92800,139000],
 ["10-20",93000,139000],
 ['11-01',87000,137500],['11-02',87000,null],['11-15',83000,null],
 ['12-08',73600,null],['12-11',null,130500],['12-19',71400,null],['12-29',74600,133000]
]){
 newsAgri.forEach((s,i)=>{
  const row=s.observations.find(o=>o.date==='2026-'+day);
  assert.equal(row?.value??null,[coffee,pepper][i]);
  if(row&&day==='02-16')assert.equal(row.sourceUrl,'https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-gia-ca-phe-va-ho-tieu-duy-tri-o-muc-cao-1026530');
  else if(day==='03-24')assert.equal(row.sourceUrl,'https://www.qdnd.vn/kinh-te/tin-tuc/ban-tin-nong-san-hom-nay-gia-ca-phe-ho-tieu-di-ngang-1031702');
  else if(row)assert.ok(row.sourceUrl.includes('hom-nay-'+day.split('-').reverse().map(Number).join('-')+'-'));
 });
}

const energy=vm.runInNewContext(officialCode+'\nenergySeries');
const oil=energy(rows,market.fuelBulletins,'oil','2026-12-31');
const gas=energy(rows,market.fuelBulletins,'gas','2026-12-31');
assert.equal(market.fuelBulletins.length,59);
assert.equal(new Set(market.fuelBulletins.map(o=>o.date)).size,59);
assert.deepEqual([...oil,...gas].map(s=>s.observations.length),[61,30,62,62,29,20,251,249,248]);
assert.deepEqual([0,2,3,4,5].map(i=>oil[i].observations.find(o=>o.date==='2026-03-24').value),[30114,39666,22609,33840,40455]);
assert.deepEqual([...oil.slice(0,4)].map(s=>s.observations.find(o=>o.date==='2026-12-31').value),[18144,18904,21512,17603]);
assert.deepEqual(localizedFruit.at(-1).observations.map(o=>[o.low,o.high]),[[60000,65000],[45000,50000]]);
assert.equal(oil[0].observations[0].value,18438);
assert.equal(oil[1].observations[0].date,'2026-06-18');
assert.equal(oil[4].observations.at(-1).date,'2026-05-28');
assert.equal(oil[3].unit,'VND/kg');
assert.equal(oil[6].observations.at(-1).value,88.09);
assert.equal(oil[7].observations.at(-1).value,80.9);
assert.equal(gas[0].observations.at(-1).value,2.62);
for(const s of [...oil,...gas]){
 const dates=s.observations.map(o=>o.date);
 assert.equal(dates.join(),[...new Set(dates)].sort().join());
 assert.ok(s.observations.every(o=>o.sourceUrl.startsWith('https://')&&o.value>0));
}
assert.equal(energy([],market.fuelBulletins,'oil','2026-01-01').length,5);
assert.equal(energy([],[{...market.fuelBulletins[0],url:'https://moit.gov.vn.invalid/tin-tuc/x'}],'oil','2026-12-31').length,0);
const tunaIssues=[
 ["Cá ngừ đại dương · Phú Yên · 30 kg/con",[
  ["2026-06-22",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22","Giữa tháng 6/2026 · bản tin 22/06/2026"],
  ["2026-07-13",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26","Đầu tháng 7/2026 · bản tin 13/07/2026"],
  ["2026-08-12",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=26","Đầu tháng 8/2026 · bản tin 12/08/2026"],
  ["2026-08-21",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22","Giữa tháng 8/2026 · bản tin 21/08/2026"],
  ["2026-09-11",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=23","Đầu tháng 9/2026 · bản tin 11/09/2026"],
  ["2026-09-21",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29","Giữa tháng 9/2026 · bản tin 21/09/2026"],
  ["2026-10-20",105000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32","Giữa tháng 10/2026 · bản tin 20/10/2026"],
  ["2026-11-11",115000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_11_2026_67bd0.pdf#page=29","Đầu tháng 11/2026 · bản tin 11/11/2026"],
  ["2026-11-20",115000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26","Giữa tháng 11/2026 · bản tin 20/11/2026"],
  ["2026-12-30",115000,"https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html","Cuối tháng 12/2026 · bản tin 30/12/2026"]
 ]],
 ["Cá ngừ đại dương · Phú Yên · bản tin không nêu cỡ",[
  ["2026-01-21",100000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24","Giữa tháng 01/2026 · bản tin 21/01/2026"],
  ["2026-03-31",102000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27","Cuối tháng 3/2026 · bản tin 31/03/2026"],
  ["2026-05-29",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=22","Cuối tháng 5/2026 · bản tin 29/05/2026"],
  ["2026-06-30",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28","Cuối tháng 6/2026 · bản tin 30/06/2026"],
  ["2026-07-31",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25","Cuối tháng 7/2026 · bản tin 31/07/2026"],
  ["2026-08-28",103000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26","Cuối tháng 8/2026 · bản tin 28/08/2026"],
  ["2026-09-30",105000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27","Cuối tháng 9/2026 · bản tin 30/09/2026"],
  ["2026-10-30",105000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=26","Cuối tháng 10/2026 · bản tin 30/10/2026"],
  ["2026-11-30",115000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=28","Cuối tháng 11/2026 · bản tin 30/11/2026"],
  ["2026-12-21",115000,"https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_12_2026_335ea.pdf#page=24","Giữa tháng 12/2026 · bản tin 21/12/2026"]
 ]]
];
for(const [name,expected] of tunaIssues){
 const matches=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(matches.length,1);
 const [s]=matches;
 assert.equal(s.productKey,'seafood');
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.observations.length,expected.length);
 assert.ok(s.observations.every(o=>o.datePrecision==='publication_date'));
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.value,o.sourceUrl,o.periodLabel]),expected);
}
const phuYenIssues=[
 ["2026-01-12","Đầu tháng 01/2026 · bản tin 12/01/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_01_2026_0c52a.pdf#page=30",220000,250000,300000,104000],
 ["2026-01-21","Giữa tháng 01/2026 · bản tin 21/01/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24",220000,250000,300000,105000],
 ["2026-02-12","Đầu tháng 02/2026 · bản tin 12/02/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_02_2026__1__15154.pdf#page=22",220000,250000,300000,110000],
 ["2026-03-20","Giữa tháng 3/2026 · bản tin 20/03/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_3_2026_3df22.pdf#page=24",220000,250000,300000,95000],
 ["2026-03-31","Cuối tháng 3/2026 · bản tin 31/03/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27",220000,250000,300000,95000],
 ["2026-04-20","Giữa tháng 4/2026 · bản tin 20/04/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_4_2026_8e393.pdf#page=28",220000,250000,300000,95000],
 ["2026-05-12","Đầu tháng 5/2026 · bản tin 12/05/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_5_2026_9e791.pdf#page=22",220000,250000,300000,95000],
 ["2026-05-21","Giữa tháng 5/2026 · bản tin 21/05/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_5_2026_f8918.pdf#page=28",220000,250000,300000,95000],
 ["2026-05-29","Cuối tháng 5/2026 · bản tin 29/05/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=21",220000,250000,300000,93000],
 ["2026-06-12","Đầu tháng 6/2026 · bản tin 12/06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_6_2026_889ab.pdf#page=30",220000,250000,300000,93000],
 ["2026-06-22","Giữa tháng 6/2026 · bản tin 22/06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22",220000,250000,300000,90000],
 ["2026-06-30","Cuối tháng 6/2026 · bản tin 30/06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28",220000,250000,300000,90000],
 ["2026-07-13","Đầu tháng 7/2026 · bản tin 13/07/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26",220000,250000,300000,90000],
 ["2026-07-31","Cuối tháng 7/2026 · bản tin 31/07/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25",220000,250000,300000,90000],
 ["2026-08-12","Đầu tháng 8/2026 · bản tin 12/08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=25",220000,250000,300000,87000],
 ["2026-08-21","Giữa tháng 8/2026 · bản tin 21/08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22",220000,250000,300000,87000],
 ["2026-08-28","Cuối tháng 8/2026 · bản tin 28/08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26",220000,250000,300000,87000],
 ["2026-09-11","Đầu tháng 9/2026 · bản tin 11/09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=23",220000,250000,300000,90000],
 ["2026-09-21","Giữa tháng 9/2026 · bản tin 21/09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29",220000,250000,300000,90000],
 ["2026-09-30","Cuối tháng 9/2026 · bản tin 30/09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27",220000,250000,300000,92000],
 ["2026-10-20","Giữa tháng 10/2026 · bản tin 20/10/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32",220000,250000,300000,92000],
 ["2026-10-30","Cuối tháng 10/2026 · bản tin 30/10/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=25",220000,250000,300000,93000],
 ["2026-11-11","Đầu tháng 11/2026 · bản tin 11/11/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_11_2026_67bd0.pdf#page=29",220000,250000,300000,93000],
 ["2026-11-20","Giữa tháng 11/2026 · bản tin 20/11/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26",220000,250000,300000,93000],
 ["2026-11-30","Cuối tháng 11/2026 · bản tin 30/11/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=27",220000,250000,300000,95000],
 ["2026-12-21","Giữa tháng 12/2026 · bản tin 21/12/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_12_2026_335ea.pdf#page=24",220000,250000,300000,97000],
 ["2026-12-30","Cuối tháng 12/2026 · bản tin 30/12/2026","https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html",220000,250000,300000,97000]
];
[
 "Giá nguyên liệu tôm sú 50 con/kg · Phú Yên · kỳ bản tin",
 "Giá nguyên liệu tôm sú 40 con/kg · Phú Yên · kỳ bản tin",
 "Giá nguyên liệu tôm sú 30 con/kg · Phú Yên · kỳ bản tin",
 "Giá nguyên liệu tôm thẻ 100 con/kg · Phú Yên · kỳ bản tin"
].forEach((name,k)=>{
 const series=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(series.length,1);
 const [s]=series;
 assert.equal(s.frequency,'bulletin');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.productKey,'shrimp');
 assert.equal(s.observations.length,27);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.periodLabel,o.sourceUrl,o.value,o.datePrecision]),
  phuYenIssues.map(([date,label,url,...values])=>[date,label,url,values[k],'publication_date']));
});
for(const [name,key,unit,firstMonth,prices] of [
 [
  "Ngô nếp · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg",
  "corn",
  "đồng/kg",
  1,
  [
   47500,
   40000,
   30000
  ]
 ],
 [
  "Ngô nếp · phường Hạc Thành, Thanh Hóa · bán lẻ theo bắp",
  "corn",
  "đồng/bắp",
  4,
  [
   3500,
   3000,
   3000,
   3000,
   4000,
   4000,
   4000,
   4000,
   4000
  ]
 ],
 [
  "Ớt · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg",
  "chili",
  "đồng/kg",
  1,
  [
   82300,
   58500,
   40450,
   45450,
   42500,
   42500,
   45000,
   42500,
   48450,
   48450,
   50950,
   50950
  ]
 ],
 [
  "Khoai lang vàng · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg",
  "sweetpotato",
  "đồng/kg",
  1,
  [
   24967,
   31450,
   29950,
   29950,
   29950,
   29950,
   29950,
   31750,
   31450,
   28950,
   29950,
   31450
  ]
 ],
 [
  "Tôm thẻ (cỡ 30-40 con/kg) · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg",
  "shrimp",
  "đồng/kg",
  1,
  [
   205000,
   220000,
   180000,
   220000,
   230000,
   230000,
   220000,
   220000,
   220000,
   210000,
   210000,
   215000
  ]
 ]
]){
 const matches=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(matches.length,1);
 const s=matches[0];
 assert.deepEqual([s.productKey,s.unit,s.frequency,s.valueType],[key,unit,'monthly','point']);
 assert.equal(s.observations.length,prices.length);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.value,o.sourceUrl]),prices.map((v,i)=>{
  const m=firstMonth+i;
  return [new Date(Date.UTC(2026,m,0)).toISOString().slice(0,10),v,market.officialAgriHistory.find(r=>r.productKey==='soy'&&r.name.includes('Hạc Thành')).observations[m-1].sourceUrl];
 }));
}
const caMauInputs=["Giá nguyên liệu tôm sú 20 con/kg · Cà Mau · kỳ bản tin","Giá nguyên liệu tôm sú 30 con/kg · Cà Mau · kỳ bản tin","Giá nguyên liệu tôm thẻ 20 con/kg · Cà Mau · kỳ bản tin"].map(name=>{
 const s=market.officialAgriHistory.find(s=>s.name===name);
 assert.equal(s.frequency,'irregular');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.productKey,'shrimp');
 return officialValid(s);
});
for(const [date,label,url,...values] of [
 ["2026-01-15","Giữa tháng 01/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_01_2026_f121c.pdf#page=24",280000,165000,255000],
 ["2026-02-05","Đầu tháng 02/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_02_2026__1__15154.pdf#page=22",280000,166000,255000],
 ["2026-03-26","Cuối tháng 03/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_31_03_2026_58610.pdf#page=27",280000,165000,250000],
 ["2026-04-16","Giữa tháng 04/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_4_2026_8e393.pdf#page=28",280000,165000,248000],
 ["2026-05-07","Đầu tháng 05/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_5_2026_9e791.pdf#page=22",285000,170000,255000],
 ["2026-05-21","Cuối tháng 05/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_so_ra_ngay_29_5_2026_5bc2b.pdf#page=22",285000,170000,255000],
 ["2026-06-04","Đầu tháng 06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_6_2026_889ab.pdf#page=30",288000,170000,257000],
 ["2026-06-11","Giữa tháng 06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_22_6_2026_694be.pdf#page=22",288000,170000,257000],
 ["2026-06-25","Cuối tháng 06/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_6_2026_a85f5.pdf#page=28",300000,170000,260000],
 ["2026-07-09","Đầu tháng 07/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_13_7_2026_cb613.pdf#page=26",300000,170000,264000],
 ["2026-07-23","Cuối tháng 07/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_h___p_qu___II_2026_ra_ng__y_31_7_2026_b497a.pdf#page=25",300000,170000,264000],
 ["2026-08-06","Đầu tháng 08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_12_8_2026_93736.pdf#page=25",300000,170000,262000],
 ["2026-08-13","Giữa tháng 08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_8_2026_a226f.pdf#page=22",304000,173000,263000],
 ["2026-08-20","Cuối tháng 08/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_28_8_2026_8ef66.pdf#page=26",304000,173000,263000],
 ["2026-09-04","Đầu tháng 09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_11_9_2026_3f96b.pdf#page=24",300000,177000,265000],
 ["2026-09-17","Giữa tháng 09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_21_9_2026_4217d.pdf#page=29",300000,175000,262000],
 ["2026-09-24","Cuối tháng 09/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_9_2026_47bae.pdf#page=27",300000,175000,262000],
 ["2026-10-15","Giữa tháng 10/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_10_2026_d237c.pdf#page=32",300000,171000,260000],
 ["2026-10-22","Cuối tháng 10/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_T___ng_k___t_qu___III_2026_ra_ng__y_30_10_2026_480b4.pdf#page=26",300000,172000,262000],
 ["2026-11-12","Giữa tháng 11/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_20_11_2026_a2d86.pdf#page=26",300000,170000,264000],
 ["2026-11-26","Cuối tháng 11/2026","https://moit.gov.vn/upload/2005517/fck/files/B___n_tin_Th____tr_____ng_NLTS_s____ra_ng__y_30_11_2026_a7f04.pdf#page=28",300000,170000,265000],
 ["2026-12-24","Cuối tháng 12/2026","https://moit.gov.vn/tin-tuc/ban-tin-thi-truong-nong-lam-thuy-san-so-ra-ngay-30-12-2026.html",306000,175000,270000]
]){
 caMauInputs.forEach((points,i)=>{
  const matches=points.filter(o=>o.date===date||o.periodLabel===label);
  assert.equal(matches.length,1);
  const [o]=matches;
  assert.deepEqual([o.date,o.periodLabel,o.sourceUrl,o.value,o.datePrecision],[date,label,url,values[i],'period_chart_anchor']);
 });
}
const shrimpDN=market.officialAgriHistory.find(s=>s.name.includes('Tôm thẻ')&&s.name.includes('Đồng Nai'));
assert.deepEqual(shrimpDN.observations.map(o=>o.date.slice(5,7)),['05','06','07','08','09','10','11']);

const lamDongCorn = market.officialAgriHistory.find(s=>s.name==="Ngô hạt · Lâm Đồng · nguyên liệu thức ăn chăn nuôi · bình quân kỳ tháng");
for(const [name,key,values] of [["Gạo ST25 · Lâm Đồng · bình quân tháng","rice",[32500,33500,33500,33500,33500,33500]],["Gạo OM 5451 · Lâm Đồng · bình quân tháng","rice",[16000,19000,20000,20000,20000,20000]],["Gạo Đài Thơm 8 · Lâm Đồng · bình quân tháng","rice",[24200,22000,22000,22000,23000,null]],["Heo hơi · Lâm Đồng · bình quân tháng","hog",[65250,70750,70000,66500,61500,63500]],["Tôm thẻ chân trắng 40–45 con/kg · Lâm Đồng · bình quân tháng","shrimp",[180000,190000,null,135000,125000,150000]]]){
 const found=market.officialAgriHistory.filter(s=>s.name===name);
 assert.equal(found.length,1);
 const s=found[0];
 assert.deepEqual([s.productKey,s.frequency,s.unit,s.scope],[key,'monthly','đồng/kg','domestic']);
 const expected=values.flatMap((v,i)=>{
  if(v===null)return [];
  const m=[1,2,4,5,6,7][i],src=key==='shrimp'&&m===5?6:m;
  return [[new Date(Date.UTC(2026,m,0)).toISOString().slice(0,10),v,lamDongCorn.observations.find(o=>Number(o.date.slice(5,7))===src).sourceUrl]];
 });
 assert.equal(s.observations.length,expected.length);
 assert.deepEqual(Array.from(officialValid(s),o=>[o.date,o.value,o.sourceUrl]),expected);
}
assert.equal(lamDongCorn.unit,'đồng/kg');
assert.equal(lamDongCorn.frequency,'monthly');
for(const [date,value,file] of [['2026-01-31',10000,'02/1331'],['2026-02-28',10000,'03/1345'],['2026-04-30',10500,'07/759']]){
  const matches=lamDongCorn.observations.filter(o=>o.date===date);
  assert.equal(matches.length,1);
  assert.equal(matches[0].value,value);
  assert.equal(matches[0].sourceUrl,'https://chicucclcbpttt.lamdong.gov.vn/News/thongtinthitruong/2026/'+file+'.aspx');
  assert.equal(matches[0].periodLabel,'Tháng '+date.slice(5,7)+'/2026');
}
assert.equal(officialValid(lamDongCorn,'2026-12-31').length,lamDongCorn.observations.length);

const anGiangMonthly = [
  ["Urê Cà Mau · An Giang · giá tháng theo báo cáo SNNMT","đồng/kg",[["2026-06-30",16990,"609",3]]],
  ["DAP Cà Mau · An Giang · khảo sát xã/phường/đặc khu","đồng/kg",[["2026-06-30",22943,"609",3]]],
  ["Thép cuộn D6 CB240 · An Giang · giá công bố tháng","đồng/kg",[["2026-01-31",16250,"523",2],["2026-05-31",18360,"609",2],["2026-06-30",18165,"609",2],["2026-07-31",18165,"624",2]]],
  ["Xi măng PCB40 · An Giang · giá công bố tháng (bao 50 kg)","đồng/bao 50 kg",[["2026-05-31",85320,"609",2],["2026-06-30",86625,"609",2],["2026-07-31",86625,"624",2]]],
  ["Cát xây · An Giang · bình quân khảo sát địa phương","đồng/m³",[["2026-01-31",335667,"523",3],["2026-05-31",325000,"609",2],["2026-06-30",346500,"609",2],["2026-07-31",311250,"624",2]]],
  ["Gạch xây · An Giang · giá công bố tháng","đồng/viên",[["2026-01-31",1530,"523",3],["2026-05-31",1945,"609",3],["2026-06-30",2041,"609",3],["2026-07-31",2041,"624",3]]]
];
for(const [name,unit,checks] of anGiangMonthly){
  const series=market.officialAgriHistory.find(s=>s.name===name);
  assert.equal(series.unit,unit);
  assert.equal(series.frequency,'monthly');
  const visible=officialValid(series,'2026-12-31');
  for(const [date,value,folder,page] of checks){
    const matches=visible.filter(o=>o.date===date);
    assert.equal(matches.length,1,name+' '+date);
    assert.equal(matches[0].value,value);
    assert.ok(matches[0].sourceUrl.startsWith('https://stc.angiang.gov.vn/Lists/QuanLyVanBan/Attachments/'+folder+'/'));
    assert.ok(matches[0].sourceUrl.endsWith('#page='+page));
  }
}

for(const [day,key,value] of [['10-21','coffee',93800],['10-23','coffee',91400],['10-26','pepper',140000],['11-25','coffee',71000],['11-28','coffee',70500],['11-29','coffee',72700]]){
 const row=newsAgri.find(s=>s.productKey===key).observations.find(o=>o.date==='2026-'+day);
 assert.equal(row?.value,value);
 assert.ok(row.sourceUrl.includes('hom-nay-'+day.split('-').reverse().join('-')+'-'));
}

assert.equal(newsAgri[0].observations.find(o=>o.date==='2026-10-07').value,94000);
const dongNaiShrimp=market.officialAgriHistory.find(s=>s.name==='Tôm thẻ chân trắng 40–45 con/kg · Đồng Nai · khoảng giá tại chợ theo tháng');
assert.equal(dongNaiShrimp.unit,'đồng/kg');
assert.equal(dongNaiShrimp.frequency,'monthly');
assert.equal(dongNaiShrimp.productKey,'shrimp');
assert.deepEqual(Array.from(officialValid(dongNaiShrimp),o=>[o.date,o.low,o.high,o.sourceUrl]),[["2026-04-30",220000,250000,"https://stc.dongnai.gov.vn/uploads/stc/news/2026/05/phu-luc-thang-4.pdf#page=1"],["2026-05-31",220000,240000,"https://stc.dongnai.gov.vn/uploads/stc/news/2026/06/phu-luc-thang-5.pdf#page=1"],["2026-06-30",220000,240000,"https://stc.dongnai.gov.vn/uploads/stc/news/2026/07/bc-gia-thi-truong-thang-6.pdf#page=7"],["2026-08-31",220000,240000,"https://stc.dongnai.gov.vn/uploads/stc/news/2026/09/phu-luc-thang-8.xls"],["2026-09-30",220000,240000,"https://stc.dongnai.gov.vn/vi/news/Tin-Gia-ca-thi-truong/bao-cao-tinh-hinh-gia-ca-thi-truong-thang-9-nam-2026-12205.html?download=1&id=0#page=4"]]);
const pangasiusMean=market.officialAgriHistory.filter(s=>s.name==='Cá tra thương phẩm 0,7–1,0 kg/con · Việt Nam · giá bình quân tháng');
assert.equal(pangasiusMean.length,1);
{
 const [s]=pangasiusMean;
 assert.equal(s.productKey,'seafood');
 assert.equal(s.frequency,'monthly');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.valueType,'point');
 const june=officialValid(s).filter(o=>o.date.startsWith('2026-06'));
 assert.equal(june.length,1);
 assert.equal(june[0].date,'2026-06-30');
 assert.equal(june[0].periodLabel,'Tháng 06/2026');
 assert.equal(june[0].value,30000);
 assert.equal(june[0].sourceUrl,'https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/2026/07/thuy-san-viet-nam-sau-thang-dau-nam-2026-nuoi-trong-tiep-tuc-la-dong-luc-tang-truong-xuat-khau-ghi-nhan-tin-hieu-kha-quan/');
 assert.equal(market.officialAgriHistory.filter(r=>r.name.startsWith('Cá tra')&&r.observations.some(o=>o.sourceUrl===june[0].sourceUrl)).length,1);
}
const ctPrices=[["Cá tra thương phẩm",[["2026-01-31",34500,35000],["2026-08-31",29000,30000]]],["Cá tra giống",[["2026-01-31",82000,84000],["2026-02-28",67000,70000]]],["Mít Thái",[["2026-10-31",12000,35000],["2026-11-30",12000,35000],["2026-12-31",12000,35000]]],["Bưởi da xanh",[["2026-10-31",22000,28000],["2026-11-30",22000,28000],["2026-12-31",22000,28000]]],["Cam sành",[["2026-10-31",4000,11000],["2026-11-30",4000,11000]]],["Sầu riêng",[["2026-10-31",30000,55000],["2026-11-30",30000,55000]]],["Xoài cát Hòa Lộc",[["2026-11-30",35000,45000],["2026-12-31",35000,45000]]]];
for(const [name,expected] of ctPrices){
 const s=market.officialAgriHistory.find(r=>r.name===name+' · Cần Thơ · khoảng giá tháng');
 assert.equal(s.unit,'đồng/kg');
 assert.equal(s.frequency,'monthly');
 assert.equal(s.valueType,'range');
 assert.deepEqual(s.observations.map(o=>[o.date,o.low,o.high]),expected);
 assert.equal(new Set(s.observations.map(o=>o.sourceUrl)).size,expected.length);
 for(const o of s.observations){
  assert.ok(o.sourceUrl.startsWith('https://thongkecantho.nso.gov.vn/storage/manager/'));
  assert.ok(o.sourceUrl.endsWith('#page='+({'01':6,'02':5,'08':5,'10':4,'11':4,'12':17})[o.date.slice(5,7)]));
 }
}
assert.equal(market.officialAgriHistory.find(s=>s.name==='Cá tra thương phẩm · Cần Thơ · khoảng giá tháng').observations[1].sourceUrl,'https://thongkecantho.nso.gov.vn/storage/manager/news/6pxdtqV-e4df9631-3329-4e27-bc92-4143f942f49f.pdf#page=5');
const canThoHog=market.officialAgriHistory.find(s=>s.name.startsWith('Lợn hơi · Cần Thơ'));
for(const date of ['2026-02-28','2026-07-31']){
 const row=officialValid(canThoHog,'2026-12-31').find(o=>o.date===date);
 assert.ok(row.sourceUrl.startsWith('https://thongkecantho.nso.gov.vn/storage/manager/news/'));
 assert.ok(row.sourceUrl.endsWith('.pdf#page=5'));
}

for(const series of newsAgri){
 const october=officialValid(series,'2026-10-31').filter(o=>o.date.startsWith('2026-10-'));
 const isCoffee=series.productKey==='coffee';
 assert.equal(october.length,isCoffee?31:28);
 const mid=october.find(o=>o.date==='2026-10-14');
 assert.equal(mid.value,isCoffee?93200:139000);
 assert.ok(mid.sourceUrl.endsWith('14-10-gia-ca-phe-va-ho-tieu-tang-nhe-1060531'));
 if(isCoffee){
  const approx=october.find(o=>o.date==='2026-10-26');
  assert.equal(approx.value,89500);
  assert.match(approx.periodLabel,/xấp xỉ/);
  assert.ok(approx.sourceUrl.endsWith('26-10-gia-ca-phe-tai-tay-nguyen-duoi-muc-90-000-dong-kg-1062056'));
 }else assert.deepEqual(['07','21','23'].filter(d=>october.some(o=>o.date==='2026-10-'+d)),[]);
 const january=officialValid(series,'2026-01-31').filter(o=>o.date.startsWith('2026-01-'));
 assert.equal(january.length,series.productKey==='coffee'?26:27);
 const february=officialValid(series,'2026-02-28').filter(o=>o.date.startsWith('2026-02-'));
 assert.equal(february.length,series.productKey==='coffee'?22:26);
 for(const day of series.productKey==='coffee'?['03','05','06','10','14']:['05']){
  assert.match(february.find(o=>o.date==='2026-02-'+day).periodLabel,/xấp xỉ/);
 }
 const march=officialValid(series,'2026-03-31').filter(o=>o.date.startsWith('2026-03-'));
 assert.equal(march.length,series.productKey==='coffee'?30:28);
 assert.ok(!march.some(o=>o.date==='2026-03-14'));
 for(const day of series.productKey==='coffee'?['12','16']:['02','16','20']){
  assert.match(march.find(o=>o.date==='2026-03-'+day).periodLabel,/xấp xỉ/);
 }
 const april=officialValid(series,'2026-04-30').filter(o=>o.date.startsWith('2026-04-'));
 assert.equal(april.length,series.productKey==='coffee'?30:27);
 for(const day of series.productKey==='coffee'?['09','13','18','19','23']:['06']){
  assert.match(april.find(o=>o.date==='2026-04-'+day).periodLabel,/xấp xỉ/);
 }
 const may=officialValid(series,'2026-05-31').filter(o=>o.date.startsWith('2026-05-'));
 const coffee=series.productKey==='coffee';
 assert.equal(may.length,coffee?28:30);
 assert.ok(!may.some(o=>o.date==='2026-05-25'));
 for(const day of coffee?['08','11','12','14','15','16','18','19','20','27']:['12','18','19','22','26']){
  assert.match(may.find(o=>o.date==='2026-05-'+day).periodLabel,/xấp xỉ/);
 }
 const june=officialValid(series,'2026-06-30').filter(o=>o.date.startsWith('2026-06-'));
 assert.equal(june.length,series.productKey==='coffee'?29:30);
 if(series.productKey==='coffee')for(const day of ['03','06','16'])assert.match(june.find(o=>o.date==='2026-06-'+day).periodLabel,/xấp xỉ/);
 const july=officialValid(series,'2026-07-31').filter(o=>o.date.startsWith('2026-07-'));
 assert.equal(july.length,series.productKey==='coffee'?29:31);
 const august=officialValid(series,'2026-08-31').filter(o=>o.date.startsWith('2026-08-'));
 assert.equal(august.length,31);
 august.forEach((o,i)=>assert.equal(o.date,'2026-08-'+String(i+1).padStart(2,'0')));
 const september=officialValid(series,'2026-09-30').filter(o=>o.date.startsWith('2026-09-'));
 assert.equal(september.length,30);
 assert.equal(september[26].sourceUrl,'https://www.qdnd.vn/quoc-te/doi-song/ban-tin-nong-san-hom-nay-27-9-gia-ca-phe-tang-nhe-ho-tieu-on-dinh-1058502');
 assert.equal(officialValid({...series,observations:[{...september[26],sourceUrl:september[26].sourceUrl+'-other'}]}).length,0);
}
