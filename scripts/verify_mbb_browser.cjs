const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
try {
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://**/*',async route=>{
 if(route.request().url().includes('chart.js@4.4.8')) return route.fulfill({path:require('node:path').join(require('node:path').dirname(require.resolve('chart.js')),'chart.umd.js'),contentType:'application/javascript'});
 return route.abort();
});
await page.goto('http://127.0.0.1:8765/#co-phieu',{waitUntil:'domcontentloaded'});
// The supplementary section and all nine cards are absent; independent sections still exist.
assert.equal(await page.locator('#bo-sung-chi-tieu').count(),0);
assert.equal(await page.getByRole('heading',{name:'SỐ LIỆU BỔ SUNG',exact:true}).count(),0);
for(const id of ["propertyBondsUpdated","propertyBondsTable","propertyBondsChart","propertyBondsNote","rubberExportsUpdated","rubberExportsTable","rubberExportsChart","rubberExportsNote","rubberImportsUpdated","rubberImportsTable","rubberImportsChart","rubberImportsNote","creditBalanceUpdated","creditBalanceTable","creditBalanceChart","creditBalanceNote","creditGrowthTable","creditGrowthChart","creditGrowthNote","globalRiceUpdated","globalRiceTable","globalRiceChart","globalRiceNote","globalRubberUpdated","globalRubberTable","globalRubberChart","globalRubberNote","globalSteelUpdated","globalSteelTable","globalSteelChart","globalSteelNote","housingCpiUpdated","housingCpiTable","housingCpiChart","housingCpiNote"])assert.equal(await page.locator('#'+id).count(),0,id+' removed');
for(const id of ["propertyDataTable","retailDataTable","exportsDataTable","importsDataTable","cpiDataTable","tang-truong-tin-dung","creditGrowthContent","creditGrowthUpdated","domesticCommodityFrame","nguon","stockActualChartGrid"])assert.equal(await page.locator('#'+id).count(),1,id+' retained');


// Summaries use verified snapshot observations, not placeholders.
await page.waitForFunction(()=>['macroGrid','moneySummaryGrid','propertySummaryGrid','bondSummaryGrid','commoditySummaryGrid'].every(id=>{const el=document.getElementById(id);return el&&el.querySelector('[data-summary-key]')&&!el.textContent.includes('Chưa có dữ liệu');}));
assert.equal(await page.locator('#macroGrid [data-summary-key]').count(),6);
await page.waitForFunction(()=>['lending-rate','black-market-usd-buy','black-market-usd-sell','remittance-hcm'].every(k=>document.querySelector('[data-extra-series="'+k+'"] canvas')));
await page.waitForFunction(()=>document.querySelector('#bopContent tbody')?.textContent.includes('Cán cân vãng lai')&&document.querySelector('#bopContent tbody')?.textContent.includes('Cán cân tổng thể'));
const checkAxes=async(selector,x,y)=>{
 await page.waitForFunction(({selector,x,y})=>{
  const ch=window.Chart?.getChart(document.querySelector(selector));
  const label=ch?.$topAxisUnitLabels?.find(p=>p.axisId==='y'&&p.text===y);
  return ch?.scales.x?.options.title.display===true&&ch.scales.x.options.title.text===x&&ch.scales.y?.options.title.display===false&&ch.scales.y.options.title.text===y&&label&&label.x>=0&&label.x+label.width<=ch.width&&label.y-label.fontSize>=0&&label.y<ch.chartArea.top-3&&label.fontSize>=11&&label.fontSize<=12;
 },{selector,x,y});
};
for(const [id,first,count,unit] of [['gdpHistoryChart','Q1/2025',7,'Tỷ đồng'],['gdpGrowthHistoryChart','Q1/2025',7,'%'],['cpiHistoryChart','T1/2025',23,'%'],['retailHistoryChart','T1/2025',23,'Tỷ đồng'],['iipHistoryChart','T1/2025',23,'%'],...['exports','imports','tradeBalance'].map(k=>[k+'HistoryChart','T1/2025',23,'Triệu USD'])]){
 await checkAxes('#'+id,first.startsWith('Q')?'Quý/năm':'Tháng/năm',unit);
 await page.waitForFunction(({id,first,count})=>{const ch=window.Chart?.getChart(document.getElementById(id));return ch?.data.labels[0]===first&&ch.data.labels.length>=count&&ch.data.datasets[0].data.slice(0,count).every(v=>Number.isFinite(v));},{id,first,count});
}
await page.locator('#macro-cpi-detail .category-chart-type').selectOption('bar');
await checkAxes('#cpiHistoryChart','Tháng/năm','%');
await page.locator('#macro-cpi-detail .category-chart-type').selectOption('line');
await checkAxes('#cpiHistoryChart','Tháng/năm','%');
assert.ok(await page.locator('#cpiDataTable tbody tr').count()>=23);
assert.ok((await page.locator('#cpiDataTable tbody').textContent()).includes('T1/2025'));
for(const series of ['gdp_quarterly','gdp_growth','iip','trade_balance','cpi','retail','exports','imports','exchange_rate','interest_rate']){
 await page.locator('#economicSeriesSelect').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change'));},series);
 await page.waitForFunction(()=>document.querySelector('#economicChartEmpty').style.display==='none'&&document.querySelector('#economicChartSource').textContent.includes('Kỳ mới nhất'));
 const unitMap={gdp_quarterly:'Tỷ đồng',gdp_growth:'%',iip:'%',trade_balance:'Triệu USD',cpi:'%',retail:'Tỷ đồng',exports:'Triệu USD',imports:'Triệu USD',exchange_rate:'VND/USD',interest_rate:'%/năm'};
 await checkAxes('#economicChart',series.startsWith('gdp')?'Quý/năm':'Tháng/năm',unitMap[series]);
 const expected=series.startsWith('gdp')?['Q1/2025',7]:['T1/2025',series==='exchange_rate'?22:23];
 await page.waitForFunction(([first,count])=>{const ch=window.economicChartInstance;return ch?.data.labels[0]===first&&ch.data.labels.length>=count&&ch.data.datasets[0].data.slice(0,count).every(v=>Number.isFinite(v));},expected);
}

await checkAxes('#bopChart','Quý/năm','Triệu USD');
await checkAxes('#propertyHistoryChart','Quý/năm','Căn/căn hộ/lô');
await checkAxes('#interestRatesChart','Ngày/tháng/năm','%/năm');
await checkAxes('#creditGrowthHistoryChart','Ngày/tháng/năm','%');
await checkAxes('#extra-black-market-usd-buy-chart','Ngày/tháng/năm','VND/USD');
await checkAxes('#extra-remittance-hcm-chart','Quý/năm','Triệu USD');
// User removed the three standalone bond market charts; the compact summaries and yield chart remain.
assert.equal(await page.locator('#bondSeriesCharts, [id^="bond-extra-"]').count(),0);
assert.equal(await page.locator('#bondCombinedChart').count(),1);
await page.locator('#stockSymbol').selectOption('MBB');
const daily=JSON.parse(require('node:fs').readFileSync('data/stock-quotes.json','utf8')).quotes.MBB;
await page.waitForFunction(expected=>document.querySelector('#stockProfilePrice')?.textContent===expected, new Intl.NumberFormat('vi-VN').format(daily.close_vnd)+' đ');
assert.ok((await page.locator('#stockProfilePriceDate').innerText()).includes(daily.date.split('-').reverse().join('/')));
if(Number.isFinite(daily.change_vnd)&&Number.isFinite(daily.change_pct)){
 const sign=n=>n>0?'+':n<0?'−':'';
 // The persisted percentage is rounded to 4 decimals; the UI formats the exact
 // ratio of the two verified closes, avoiding double rounding (e.g. 50/16950).
 assert.ok(Number.isInteger(daily.previous_close_vnd)&&daily.previous_close_vnd>0);
 const delta=daily.close_vnd-daily.previous_close_vnd, exactPct=delta/daily.previous_close_vnd*100;
 assert.equal(daily.change_vnd,delta);
 assert.ok(Math.abs(daily.change_pct-exactPct)<=0.0000500001,'stored change_pct agrees with the exact ratio to four decimals');
 const expected=sign(delta)+new Intl.NumberFormat('vi-VN').format(Math.abs(delta))+' đ ('+sign(exactPct)+new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(Math.abs(exactPct))+'%)';
 await page.waitForFunction(expected=>document.querySelector('#stockProfileChange')?.textContent===expected,expected);
 assert.ok((await page.locator('#stockProfileIntraday').textContent()).includes('Mở'));
}
await page.waitForFunction(()=>document.querySelector('#stockProfileDailyBasis')?.textContent.includes('Q3/2026')&&document.querySelector('#stockProfileEps')?.textContent!=='—');
assert.ok((await page.locator('#stockProfileDailyBasis').innerText()).includes('chưa xác minh đăng ký'));
await page.locator('#stockProfileTabFinance').click();
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
await page.locator('#stockReportBasis').selectOption('consolidated');
const number=s=>Number(s.replace(/,/g,''));
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of Object.entries({'Q1/2025':1.24,'Q2/2025':1.28,'Q3/2025':1.66,'Q4/2025':1.50,'Q1/2026':1.48,'Q2/2026':1.36,'Q3/2026':1.26})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}
await page.locator('#stockProfileTabCharts').click();
await page.waitForFunction(()=>document.querySelectorAll('#stockActualChartGrid canvas').length>2);
const readAxisState=()=>page.locator('#stockActualChartGrid canvas').evaluateAll(els=>els.map(el=>{
 const ch=window.Chart.getChart(el);
 return Object.fromEntries(Object.entries(ch.scales).map(([k,s])=>{
  if(k==='x')return [k,[s.options.title.display,s.options.title.text]];
  const label=ch.$topAxisUnitLabels?.find(p=>p.axisId===k&&p.text===s.options.title.text);
  const shown=s.options.title.display===false&&Boolean(label&&label.x>=0&&label.x+label.width<=ch.width&&label.y-label.fontSize>=0&&label.y<ch.chartArea.top-3);
  return [k,[shown,s.options.title.text]];
 }));
}));
let axes=await readAxisState();
assert.ok(axes.length>2);
for(const chart of axes){
 assert.deepEqual(chart.x,[true,'Quý/năm']);
 for(const [key,expected] of Object.entries({money:'tỷ đồng',percent:'%',multiple:'lần',perShare:'đ/cp'}))if(chart[key])assert.deepEqual(chart[key],[true,expected]);
}
assert.ok(axes.some(chart=>chart.money)&&axes.some(chart=>chart.percent)&&axes.some(chart=>chart.multiple));
const titles=await page.locator('#stockActualChartGrid h3').allTextContents();
assert.ok(titles.some(t=>t.includes('ROA')));
assert.ok(titles.some(t=>t.includes('CHO VAY')||t.includes('THU NHẬP LÃI')));
await page.locator('#stockActualChartGroup').selectOption('valuation');
assert.ok(await page.locator('#stockActualChartGrid canvas').count()>0);
assert.ok((await page.locator('#stockActualChartGrid h3').allTextContents()).every(t=>/ROA|ROE|ĐỊNH GIÁ|GIÁ ĐÓNG CỬA/.test(t)));
await page.locator('#stockActualChartGroup').selectOption('all');
await page.locator('#stockUnit').selectOption('million');
await page.waitForFunction(()=>Array.from(document.querySelectorAll('#stockActualChartGrid canvas')).some(el=>window.Chart.getChart(el)?.scales?.money?.options?.title?.text==='triệu đồng'));
axes=await readAxisState();assert.ok(axes.filter(chart=>chart.money).every(chart=>chart.money[1]==='triệu đồng'));
await page.locator('#stockUnit').selectOption('billion');
// Verify desktop/mobile full-width domestic geometry without third-party network responses.
for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 await page.setViewportSize(viewport);
 if(viewport.width===390)await page.waitForFunction(()=>{
  const ch=window.Chart?.getChart(document.getElementById('cpiHistoryChart'));
  const label=ch?.$topAxisUnitLabels?.find(p=>p.text==='%');
  return ch?.width<=390&&label?.fontSize===11&&label.x+label.width<=ch.width&&label.y-label.fontSize>=0&&label.y<ch.chartArea.top-3;
 });
 const layout=await page.evaluate(()=>{
  const a=document.querySelector('#hang-hoa .commodity-domestic-column'),b=document.querySelector('#hang-hoa .commodity-market-split');
  const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
  return {columns:b.children.length,left:Math.abs(x.left-y.left),width:Math.abs(x.width-y.width),header:getComputedStyle(a.querySelector('.commodity-column-title')).backgroundColor,frameWidth:a.querySelector('iframe').getBoundingClientRect().width};
 });
 assert.ok(layout.columns===1&&layout.left<2&&layout.width<2,JSON.stringify(layout));
 assert.equal(layout.header,'rgb(244, 242, 255)');
 assert.ok(layout.frameWidth>0);
}
await page.setViewportSize({width:1440,height:1000});
const group=key=>page.locator('#hang-hoa [data-domestic-category="'+key+'"]').click();
async function checkMonthlyPrices(rows){
 await page.waitForFunction(rows=>rows.every(([name,values])=>{
  const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
  return c&&window.Chart?.getChart(c)?.data.datasets[0].data.filter(Number.isFinite).join(',')===values;
 }),rows);
}
const product=i=>page.locator('#domesticProductButtons [data-domestic-product="'+i+'"]').click();
const productCount=()=>page.locator('#domesticProductButtons button').count();
const assertEmbed=async slug=>{
 assert.ok(await page.locator('#domesticCommodityFrame').isVisible());
 assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-'+slug+'-hom-nay'));
 assert.ok(await page.locator('#domesticFoodReference').isHidden());
};
async function checkTayDo(label,expected){
 await page.waitForFunction(({label,expected})=>{
  const c=Array.from(document.querySelectorAll('#domesticOfficialHistory canvas')).find(el=>el.getAttribute('aria-label')?.includes(label));
  const data=c&&window.Chart?.getChart(c)?.data;
  const dateLabel=new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium'}).format(new Date(2026,11,31));
  return data?.datasets[0].data[data.labels.indexOf(dateLabel)]===expected;
 },{label,expected});
}
await group('metals');await assertEmbed('thep');await checkTayDo('Thép Tây Đô cuộn D6',14310);assert.equal(await page.locator('#domesticCategoryLinks a').count(),2);
await group('energy');await assertEmbed('xang-dau');assert.equal(await productCount(),3);
const energyCounts=()=>page.locator('#domesticOfficialHistory canvas').evaluateAll(list=>list.map(c=>window.Chart.getChart(c).data.datasets[0].data.filter(Number.isFinite).length));
assert.deepEqual(await energyCounts(),[61,30,62,62,29,20,251,249]);
assert.match(await page.locator('#domesticQuoteBoard').innerText(),/Quốc tế · Dầu Brent/);
await product(1);assert.ok(await page.locator('#domesticCommodityFrame').isHidden());
await page.waitForFunction(()=>document.querySelector('#dailyRetailMarket')?.textContent.includes('Petrolimex'));
for(const brand of ['Saigon Petro','Pacific Petro','PV GAS'])assert.ok((await page.locator('#dailyRetailMarket').innerText()).includes(brand));
await product(2);await page.waitForFunction(()=>document.querySelector('#dailyRetailMarket').textContent.includes('LNG Nhật Bản'));
assert.deepEqual(await energyCounts(),[248]);
await group('gold');assert.ok(await page.locator('#domesticProductButtons').isHidden());
await page.waitForFunction(()=>document.querySelector('#dailyRetailMarket')?.textContent.includes('XAU/USD'));
const goldText=await page.locator('#dailyRetailMarket').innerText();
for(const label of ['SJC','PNJ','DOJI','Bảo Tín Minh Châu','Mua vào','Bán ra','Giá vàng quốc tế'])assert.ok(goldText.includes(label),label);
await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#goldSjc30DayChart'));return ch?.data.labels.length===30&&ch.data.datasets.length===2&&ch.data.datasets.every(d=>d.spanGaps===false);});
const goldHeaders=await page.locator('#goldDomesticPrices th').allTextContents();
assert.equal(goldHeaders.at(-1),'Tăng/giảm so với hôm qua');assert.ok(!goldHeaders.includes('Nguồn'));
assert.ok(await page.locator('#goldDomesticPrices tbody tr').count()>=8);
assert.ok(await page.locator('#goldDomesticPrices tbody tr').evaluateAll(rows=>rows.every(r=>r.querySelector('.gold-day-change')||r.lastElementChild.textContent.includes('Chưa có đối chiếu'))));
assert.equal(await page.locator('#goldWorldLiveChart script').count(),1);
assert.equal(JSON.parse(await page.locator('#goldWorldLiveChart script').textContent()).symbol,'FX_IDC:XAUUSD');
assert.equal(await page.locator('.gold-world-card a.gold-source-link').getAttribute('href'),'https://webgia.com/gia-vang/the-gioi/');
await page.setViewportSize({width:390,height:844});
assert.ok(await page.locator('#goldDomesticPrices .table-scroll').evaluate(el=>el.scrollWidth>=el.clientWidth&&el.clientWidth<=390));
assert.ok(await page.locator('#goldSjc30DayChart').evaluate(el=>el.getBoundingClientRect().width<=390));
await page.setViewportSize({width:1440,height:1000});
await group('metals');await assertEmbed('thep');assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Thép Tây Đô cuộn D6'));
await group('materials');
for(const [i,slug,label] of [[0,'phan-bon','Urê Cà Mau'],[1,'xi-mang','Xi măng Tây Đô PCB40'],[2,'cat-xay-dung','Cát vàng'],[3,'da-xay-dung','Đá 1x2'],[4,'gach-xay-dung','Gạch xây · An Giang']]){
 await product(i);await assertEmbed(slug);
 assert.ok(await page.locator('#domesticOfficialHistory').isVisible());
 assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes(label));
}
await group('materials');await product(1);await assertEmbed('xi-mang');await checkTayDo('Xi măng Tây Đô PCB40',80000);
assert.equal(await page.locator('#hang-hoa [data-domestic-category="overview"]').count(),0);
assert.equal(await page.locator('#hang-hoa [data-domestic-category]').count(),8);
await group('meat-seafood');
assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Chăn nuôi – thủy sản');
assert.equal(await productCount(),5);
for(const [i,slug] of [[0,'heo-hoi'],[1,'thit-trung'],[2,'thuy-san'],[3,'tom']]){
 await product(i);await assertEmbed(slug);
 assert.equal(await page.locator('#domesticShrimpRetail').isVisible(),i===3);
 if(i===1)assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Bò hơi (Hiếu Phụng)'));
 else{
  assert.ok(await page.locator('#domesticOfficialHistory').isVisible());
  const contents=await page.locator('#domesticOfficialHistory').innerText();
  if(i===3)await page.waitForFunction(rows=>rows.every(([name,values])=>{
   const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
   const ch=c&&window.Chart?.getChart(c);
   return ch?.data.datasets[0].data.filter(Number.isFinite).join(',')===values&&c.closest('.gold-chart-card').textContent.includes('Cuối tháng 12/2026');
  }),[
  [
    "Giá nguyên liệu tôm sú 50 con/kg · Phú Yên · kỳ bản tin",
    "220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000,220000"
  ],
  [
    "Giá nguyên liệu tôm sú 40 con/kg · Phú Yên · kỳ bản tin",
    "250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000,250000"
  ],
  [
    "Giá nguyên liệu tôm sú 30 con/kg · Phú Yên · kỳ bản tin",
    "300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000,300000"
  ],
  [
    "Giá nguyên liệu tôm thẻ 100 con/kg · Phú Yên · kỳ bản tin",
    "104000,105000,110000,95000,95000,95000,95000,95000,93000,93000,90000,90000,90000,90000,87000,87000,87000,90000,90000,92000,92000,93000,93000,93000,95000,97000,97000"
  ]
]);
  if(i===3)await page.waitForFunction(rows=>rows.every(([name,values])=>{
   const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
   const ch=c&&window.Chart?.getChart(c);
   return ch?.data.datasets[0].data.filter(Number.isFinite).join(',')===values&&c.closest('.gold-chart-card').textContent.includes('Cuối tháng 12/2026');
  }),[
   ["Giá nguyên liệu tôm sú 20 con/kg · Cà Mau · kỳ bản tin","280000,280000,280000,280000,280000,280000,285000,285000,285000,288000,288000,300000,300000,300000,300000,304000,304000,300000,300000,300000,300000,300000,300000,300000,300000,300000,306000"],
   ["Giá nguyên liệu tôm sú 30 con/kg · Cà Mau · kỳ bản tin","165000,165000,166000,165000,165000,165000,170000,170000,170000,170000,170000,170000,170000,170000,170000,173000,173000,177000,175000,175000,171000,172000,170000,170000,170000,170000,175000"],
   ["Giá nguyên liệu tôm thẻ 20 con/kg · Cà Mau · kỳ bản tin","255000,255000,255000,252000,250000,248000,255000,255000,255000,257000,257000,260000,264000,264000,262000,263000,263000,265000,262000,262000,260000,262000,264000,264000,265000,265000,270000"]
  ]);
  if(i===3)await page.waitForFunction(()=>{
   const c=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Tôm thẻ chân trắng 40–45 con/kg"]');
   const ch=c&&window.Chart?.getChart(c);
   return ch?.data.datasets[0].data.filter(Number.isFinite).join(',')==='220000,220000,220000,220000,220000'&&
    ch.data.datasets[1].data.filter(Number.isFinite).join(',')==='250000,240000,240000,240000,240000'&&ch.data.datasets[0].data.includes(null);
  });
  if(i===2)await page.waitForFunction(rows=>rows.every(([name,values])=>{
   const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
   const ch=c&&window.Chart?.getChart(c);
   return ch?.data.datasets[0].data.filter(Number.isFinite).join(',')===values;
  }),[
   ["Cá ngừ đại dương · Phú Yên · 30 kg/con","103000,103000,103000,103000,103000,103000,105000,115000,115000,115000"],
   ["Cá ngừ đại dương · Phú Yên · bản tin không nêu cỡ","100000,102000,103000,103000,103000,103000,105000,105000,115000,115000"]
  ]);
  if(i===2)await page.waitForFunction(()=>{
   const c=document.querySelector('#domesticOfficialHistory canvas[aria-label="Cá tra thương phẩm 0,7–1,0 kg/con · Việt Nam · giá bình quân tháng"]');
   const ch=c&&window.Chart?.getChart(c);
   const card=c?.closest('.gold-chart-card');
   return ch?.data.datasets.length===1&&ch.data.datasets[0].data.filter(Number.isFinite).join(',')==='30000'&&
    card.textContent.includes('Tháng 06/2026')&&card.querySelector('a')?.href==='https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/2026/07/thuy-san-viet-nam-sau-thang-dau-nam-2026-nuoi-trong-tiep-tuc-la-dong-luc-tang-truong-xuat-khau-ghi-nhan-tin-hieu-kha-quan/';
  });
  if(i===2)await page.waitForFunction(()=>{
   const c=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Cá tra giống · Cần Thơ"]');
   const ch=c&&window.Chart?.getChart(c);
   const fish=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Cá tra thương phẩm · Cần Thơ"]');
   const prices=fish&&window.Chart?.getChart(fish)?.data.datasets;
   return prices?.[0].data.filter(v=>v!==null).join(',')==='34500,29000'&&prices[1].data.filter(v=>v!==null).join(',')==='35000,30000'&&
    ch?.data.datasets[0].data.filter(v=>v!==null).join(',')==='82000,67000'&&ch.data.datasets[1].data.filter(v=>v!==null).join(',')==='84000,70000';
  });
  assert.ok(contents.includes(i===0?'Heo hơi · Đồng Nai':i===2?'Cá tra nguyên liệu':'tôm sú 20 con/kg'));
  if(i===3)await checkMonthlyPrices([["Tôm thẻ chân trắng 40–45 con/kg · Lâm Đồng · bình quân tháng","180000,190000,135000,125000,150000"]]);
  if(i===3)await checkMonthlyPrices([["Tôm thẻ (cỡ 30-40 con/kg) · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg","205000,220000,180000,220000,230000,230000,220000,220000,220000,210000,210000,215000"]]);
  if(i===0)await checkMonthlyPrices([["Heo hơi · Lâm Đồng · bình quân tháng","65250,70750,70000,66500,61500,63500"]]);
  if(i===0)await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticOfficialHistory canvas'));return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).join(',')==='70000,65000,69000,68000,63000,60000,57000,57000,56000,54500'&&ch.data.datasets[1].data.filter(v=>v!==null).join(',')==='72000,69000,70000,69000,67000,62000,60000,58000,57000,55500'&&ch.data.datasets.every(d=>d.showLine===true&&d.spanGaps===true&&d.tension===0&&d.data.includes(null)&&d.segment.borderDash({p0:{skip:false},p1:{skip:false},p0DataIndex:10,p1DataIndex:12}).join(',')==='5,4'&&d.segment.borderDash({p0:{skip:false},p1:{skip:false},p0DataIndex:10,p1DataIndex:11}).length===0);});
 }
}
assert.ok((await page.locator('#domesticShrimpRetailFrame').getAttribute('src')).endsWith('/gia-thuy-san-hom-nay'));
 assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),19);
 await page.waitForFunction(()=>{const canvases=[...document.querySelectorAll('#domesticOfficialHistory canvas')];const check=(size,lo,hi)=>{const c=canvases.find(c=>c.getAttribute('aria-label').includes('ao bạt '+size+' con/kg'));const ch=c&&window.Chart?.getChart(c);return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).length===6&&ch.data.datasets[0].data.filter(v=>v!==null).at(-1)===lo&&ch.data.datasets[1].data.filter(v=>v!==null).at(-1)===hi&&ch.data.datasets.every(d=>d.spanGaps&&d.data.includes(null));};return check(30,176000,181000)&&check(40,147000,152000);});
await product(4);assert.ok(await page.locator('#domesticCommodityFrame').isHidden());assert.ok(await page.locator('#domesticAgriHistory').isHidden());assert.ok(await page.locator('#domesticShrimpRetail').isHidden());
await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticOfficialHistory canvas'));return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).length===218&&ch.data.datasets[1].data.filter(v=>v!==null).length===218&&ch.data.datasets[0].data.filter(v=>v!==null).at(-1)===250000&&ch.data.datasets[1].data.filter(v=>v!==null).at(-1)===450000&&ch.data.datasets.every(d=>d.showLine&&d.spanGaps&&d.data.includes(null));});
assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),2);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('đồng/lít'));assert.ok((await page.locator('#domesticProductSource').innerText()).includes('nguồn công bố'));
await group('food');
assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Lương thực');
assert.equal(await productCount(),5);
await assertEmbed('lua-gao');
await checkMonthlyPrices([["Gạo ST25 · Lâm Đồng · bình quân tháng","32500,33500,33500,33500,33500,33500"],["Gạo OM 5451 · Lâm Đồng · bình quân tháng","16000,19000,20000,20000,20000,20000"],["Gạo Đài Thơm 8 · Lâm Đồng · bình quân tháng","24200,22000,22000,22000,23000"]]);
await page.waitForFunction(()=>['Jasmine','IR50404','OM6976'].every((name,i)=>{
 const c=document.querySelector('#domesticOfficialHistory canvas[aria-label="Lúa '+name+' khô · ĐBSCL · bình quân tuần"]');
 const values=c&&window.Chart?.getChart(c)?.data.datasets[0].data.filter(Number.isFinite);
 return values&&values.slice(0,20).join(',')===['7700,7800,7800,7800,7900,7950,8050,7850,7350,7250,7300,7200,6900,7150,7200,7200,7200,7200,7300,7400','6700,6780,6800,6820,6820,6840,6960,6940,6920,6560,6520,6520,6480,6540,6700,6700,6720,6720,6620,6720','7133,7200,7233,7267,7233,7233,7267,7533,7500,6833,6700,6633,6733,6800,7133,7100,7100,7067,6767,7133'][i];
}));
assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Lúa IR50404 khô'));await product(1);await assertEmbed('rau-cu');await page.waitForFunction(()=>document.querySelector('#domesticOfficialHistory')?.textContent.includes('Cà chua · Hà Nội'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),10);
await checkLocalPrices('vegetables');
await checkFruitBulletins([["Cà chua · Hà Nội · khoảng giá khảo sát bán lẻ","15000,10000,20000,20000,17000,20000,25000,19000,20000,19000,20000","25000,15000,25000,25000,19000,25000,30000,20000,25000,20000,22000"],["Khoai tây · Hà Nội · khoảng giá khảo sát bán lẻ","15000,18000,18000,18000,15000,15000,18000,15000,19000,19000","30000,20000,20000,20000,20000,22000,20000,20000,20000,20000"],["Dưa chuột · Hà Nội · khoảng giá khảo sát bán lẻ","15000,19000,19000,20000,19000","25000,20000,20000,22000,20000"]]);
 await page.waitForFunction(()=>{const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label').includes('Dưa leo · ĐBSCL · bình quân thu mua tháng'));const ch=c&&window.Chart?.getChart(c);return ch?.data.datasets[0].data.filter(v=>v!==null).join(',')==='8700,10900'&&ch.data.datasets[0].data.includes(null);});
 await page.waitForFunction(()=>{const c=Array.from(document.querySelectorAll('#domesticOfficialHistory canvas')).find(c=>c.getAttribute('aria-label').includes('Bí đao · ĐBSCL'));const a=c&&window.Chart?.getChart(c);return a?.data.datasets[0].data.filter(v=>v!==null).join(',')==='13789,13600,13143'&&a.data.datasets[0].spanGaps===true;});
 assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Dưa leo · Cà Mau'));
await product(2);
assert.ok(await page.locator('#domesticCommodityFrame').isHidden());
assert.ok(await page.locator('#domesticFoodReference').isVisible());
await page.waitForFunction(()=>document.querySelector('#domesticFoodReferenceData')?.textContent.includes('508'));
assert.ok((await page.locator('#domesticFoodReference').innerText()).includes('Không dùng giá thế giới thay giá nội địa.'));
assert.ok((await page.locator('#domesticProductSource').getAttribute('href')).endsWith('/gia-dau-nanh-the-gioi'));
assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Đậu tương khô · Hà Nội'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),2);
await product(3);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Ngô hạt · Lâm Đồng'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),5);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('đồng/bắp'));assert.ok((await page.locator('#domesticProductSource').getAttribute('href')).endsWith('/gia-bap-ngo-the-gioi'));
await checkMonthlyPrices([["Ngô nếp · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg","47500,40000,30000"],["Ngô nếp · phường Hạc Thành, Thanh Hóa · bán lẻ theo bắp","3500,3000,3000,3000,4000,4000,4000,4000,4000"]]);
assert.ok((await page.locator('#domesticFoodReferenceData').innerText()).includes('211,8'));
await page.locator('#domesticBenchmarkHistory > summary').click();
await page.locator('#domesticBenchmarkSelect').selectOption('wb-monthly-maize');
await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticBenchmarkData canvas'));return ch?.data.labels[0]==='01/2026'&&ch.data.datasets[0].data.filter(v=>v!==null).length===11&&ch.data.datasets[0].spanGaps===false;});
await product(0);await assertEmbed('lua-gao');
await page.waitForFunction(()=>{
 const c=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Lúa OM 18 (ướt) vụ Hè Thu"]');
 const ch=c&&window.Chart?.getChart(c);
 return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).length===23&&ch.data.datasets[1].data.filter(v=>v!==null).at(-1)===6200;
});

await product(4);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Khoai lang trắng sữa'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),6);
await checkMonthlyPrices([["Khoai lang vàng · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg","24967,31450,29950,29950,29950,29950,29950,31750,31450,28950,29950,31450"]]);
await page.waitForFunction(()=>{
 const c=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Khoai lang tím Nhật (loại xô)"]');
 const ch=c&&window.Chart?.getChart(c);
 return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).length===85&&ch.data.datasets[1].data.filter(v=>v!==null).at(-1)===11600;
});
await page.waitForFunction(()=>{
 const c=document.querySelector('#domesticOfficialHistory canvas[aria-label*="Khoai lang tím Nhật loại xô"]');
 const values=c&&window.Chart?.getChart(c)?.data.datasets[0].data.filter(v=>v!==null);
 return values?.length===86&&values.at(-1)===696000;
});
await group('fruit');assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Trái cây');
assert.equal(await productCount(),9);await assertEmbed('trai-cay');assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Bưởi da xanh · Hà Nội'));await product(1);await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticOfficialHistory canvas'));return ch?.data.datasets.length===2&&ch.data.datasets[0].data.filter(v=>v!==null).length===216&&ch.data.datasets[0].data.filter(v=>v!==null).at(-1)===18000&&ch.data.datasets[1].data.filter(v=>v!==null).at(-1)===35000&&ch.data.datasets.every(d=>d.showLine&&d.spanGaps&&d.data.includes(null));});assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),5);await product(2);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Dưa hấu · Hà Nội'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),9);await checkLocalPrices('watermelon');assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Dưa hấu · Cà Mau'));
await product(6);assert.ok(await page.locator('#domesticCommodityFrame').isHidden());
const dragonRows=JSON.parse(require('node:fs').readFileSync('data/market-prices.json','utf8')).agriPriceHistory.find(s=>s.id==='bgns-dragonfruit').observations;
assert.deepEqual(dragonRows.filter(o=>o.date<='2026-12-30').map(o=>[o.date,o.low,o.high]),[['2026-12-27',11000,11000],['2026-12-28',11000,12000],['2026-12-30',10000,11000]]);
await page.waitForFunction(rows=>{
 const ch=window.Chart?.getChart(document.querySelector('#domesticAgriHistory canvas'));
 return ch?.data.datasets.length===2&&ch.data.labels.length>300&&ch.data.datasets.every((d,i)=>
   d.data.filter(v=>v!==null).join(',')===rows.map(o=>i?o.high:o.low).join(',')&&
   d.showLine===true&&d.spanGaps===true&&d.tension===0&&d.data.includes(null));
},dragonRows);
await checkLocalPrices('dragonfruit');
assert.ok((await page.locator('#domesticAgriHistory').innerText()).includes('Thanh long ruột trắng'));
await product(7);assert.ok((await page.locator('#domesticAgriHistory').innerText()).includes('Chưa có quan sát nội địa'));
assert.equal(await page.locator('#domesticAgriHistory a').getAttribute('href'),'https://banggianongsan.com/gia-chuoi/');
assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Chuối cấy mô tươi'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),4);
 await page.waitForFunction(()=>{const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label').includes('Chuối già · ĐBSCL'));const ch=c&&window.Chart?.getChart(c);return ch?.data.datasets[0].data.filter(v=>v!==null).join(',')==='5000,5000,5000'&&ch.data.datasets[0].data.includes(null);});assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Chuối sim · ĐBSCL'));assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Chuối · Cà Mau'));
async function checkLocalPrices(key){
 const series=JSON.parse(require('node:fs').readFileSync('data/market-prices.json','utf8')).officialAgriHistory
  .filter(s=>s.productKey===key&&s.name.endsWith(' · ước tính tuần theo bản tin'));
 assert.equal(series.length,({mango:3,dragonfruit:2,watermelon:3,vegetables:2})[key]);
 await page.waitForFunction(series=>series.every(s=>{
  const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===s.name);
  const d=c&&window.Chart?.getChart(c)?.data.datasets[0].data;
  return d&&d.filter(Number.isFinite).join(',')===s.observations.map(o=>o.value).join(',');
 }),series);
}
async function checkFruitBulletins(rows){
 await page.waitForFunction(rows=>rows.every(([name,low,high])=>{
  const c=Array.from(document.querySelectorAll('#domesticOfficialHistory canvas')).find(c=>c.getAttribute('aria-label')===name);
  const d=c&&window.Chart?.getChart(c)?.data.datasets;
  return d?.[0].data.filter(Number.isFinite).join(',')===low&&d[1].data.filter(Number.isFinite).join(',')===high;
 }),rows);
}
await product(3);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Dừa khô nguyên liệu'));assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('đồng/chục 12 trái'));
await checkFruitBulletins([["Dừa khô · ĐBSCL · thương lái tự thu hoạch","35000,40000,20000,25000,50000","45000,45000,30000,40000,60000"],["Dừa khô · ĐBSCL · thu hoạch sẵn","50000,50000,35000,50000","55000,55000,45000,60000"],["Dừa khô · ĐBSCL · thu hoạch sẵn đạt chuẩn xuất khẩu","65000,75000","70000,80000"]]);
await product(4);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Măng cụt bán xô'));
await checkFruitBulletins([["Măng cụt · ĐBSCL · bán cho thương lái và vựa, không nêu hạng","22000,35000","30000,40000"]]);
await product(5);
await page.waitForFunction(()=>{
 const charts=Array.from(document.querySelectorAll('#domesticOfficialHistory canvas'));
 const matches=(name,month,low,high)=>{
  const canvas=charts.find(c=>c.getAttribute('aria-label')?.startsWith(name));
  const data=canvas&&window.Chart?.getChart(canvas)?.data;
  if(!data)return false;
  const i=data.labels.indexOf(new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium'}).format(new Date(2026,month-1,9)));
  return data.datasets[0].data[i]===low&&data.datasets[1].data[i]===high;
 };
 return matches('Mít ruột đỏ · Đồng Tháp',11,25000,30000)&&matches('Mít Thái siêu sớm · Đồng Tháp',10,40000,40000);
});
await page.waitForFunction(()=>{const c=document.querySelector('#domesticOfficialHistory canvas');const ch=c&&window.Chart?.getChart(c);return ch?.data.datasets[0].data.filter(v=>v!==null).join(',')==='5000,25000,25000'&&ch.data.datasets[1].data.filter(v=>v!==null).join(',')==='7000,30000,30000'&&ch.data.datasets.every(d=>d.spanGaps&&d.data.includes(null));});
await product(8);assert.ok(await page.locator('#domesticCommodityFrame').isHidden());assert.ok(await page.locator('#domesticAgriHistory').isHidden());
await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticOfficialHistory canvas'));return ch?.data.datasets.length===1&&ch.data.datasets[0].data.filter(v=>v!==null).length===21&&ch.data.datasets[0].data.includes(25667)&&ch.data.datasets[0].data.filter(v=>v!==null).at(-1)===23500&&ch.data.datasets[0].data.includes(null)&&ch.data.datasets[0].showLine;});assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),6);
await checkLocalPrices('mango');
await group('agriculture');assert.equal(await productCount(),9);
await page.waitForFunction(()=>document.querySelector('#domesticOfficialHistory')?.textContent.includes('bình quân tuần'));
assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),4);
await page.waitForFunction(()=>{const canvases=[...document.querySelectorAll('#domesticOfficialHistory canvas')];const coffee=canvases.find(c=>c.getAttribute('aria-label')?.includes('Cà phê nhân xô · Đắk Lắk · giá bình quân tại mốc bản tin'));
const prices=coffee&&window.Chart?.getChart(coffee)?.data.datasets[0].data.filter(v=>v!==null);
if(prices?.length!==219||prices.at(-1)!==74000)return false;
const c=canvases.find(c=>c.getAttribute('aria-label')?.includes('Báo Quân đội nhân dân'));const ch=c&&window.Chart?.getChart(c);const ds=ch?.data.datasets[0];return ds?.data.filter(v=>v!==null).length===339&&ds.data.filter(v=>v!==null)[0]===98700&&ds.data.filter(v=>v!==null).at(-1)===74600&&ds.data.includes(null)&&ds.showLine&&ds.spanGaps;});
const quoteBoard=page.locator('#domesticQuoteBoard');
const coffeeRow=quoteBoard.locator('.quote-row').filter({hasText:'Báo Quân đội nhân dân'}).filter({hasText:'Cà phê'});
assert.equal(await quoteBoard.locator('.quote-row').count(),5);
assert.equal(await coffeeRow.getAttribute('data-latest'),'false');
const decemberCoffee=quoteBoard.locator('.quote-row').filter({hasText:'Cà phê nhân xô · Đắk Lắk · giá bình quân tại mốc bản tin'});
async function checkLatestReference(key){
 const series=require('../data/market-prices.json').agriPriceHistory.find(s=>s.productKey===key&&s.scope==='domestic'&&s.priceType==='reference_range');
 const last=series.observations.at(-1);
 assert.ok(last.date>'2026-12-31');
 const row=quoteBoard.locator('.quote-row').filter({hasText:'Bảng Giá Nông Sản'});
 assert.equal(await row.getAttribute('data-latest'),'true');
 const content=await row.innerText();
 assert.ok(content.includes(last.date.split('-').reverse().join('/')));
 for(const price of [last.low,last.high])assert.ok(content.includes(price.toLocaleString('vi-VN')));
}
await checkLatestReference('coffee');
assert.equal(await decemberCoffee.getAttribute('data-latest'),'false');
assert.match(await decemberCoffee.innerText(),/74[.]000/);
assert.match(await decemberCoffee.innerText(),/31\/12\/2026/);
assert.match(await coffeeRow.innerText(),/74[.]600/);
assert.match(await coffeeRow.innerText(),/30\/12\/2026/);
assert.match(await coffeeRow.innerText(),/Không đổi/);
await coffeeRow.click();
const target=page.locator('#'+await coffeeRow.getAttribute('aria-controls'));
assert.ok(await target.evaluate(el=>document.activeElement===el));
const axisSpan=()=>target.locator('canvas').evaluate(c=>{const x=window.Chart.getChart(c).scales.x;return x.max-x.min+1;});
const originalSpan=await axisSpan();
for(const [label,span] of [['30 ngày',30],['90 ngày',90],['Tất cả',originalSpan]]){
 await target.getByRole('button',{name:label,exact:true}).click();
 assert.equal(await axisSpan(),span);
}
await page.setViewportSize({width:390,height:844});
assert.ok(await quoteBoard.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
await page.setViewportSize({width:1440,height:1000});
await product(1);
assert.equal(await coffeeRow.count(),0);
assert.match(await quoteBoard.innerText(),/133[.]500/);
await checkLatestReference('pepper');
const decemberPepper=quoteBoard.locator('.quote-row').filter({hasText:'Hồ tiêu · Đắk Lắk · giá thu mua tại mốc bản tin'});
assert.equal(await decemberPepper.getAttribute('data-latest'),'false');
assert.match(await decemberPepper.innerText(),/136[.]000/);
for(const [i,slug] of [[0,'ca-phe'],[1,'tieu'],[2,'cao-su'],[3,'hat-dieu'],[4,'sau-rieng']]){
 await product(i);await assertEmbed(slug);
 if(slug==='ca-phe')await page.waitForFunction(()=>{
  const c=document.querySelector('#domesticOfficialHistory canvas[aria-label="Cà phê nhân xô · Đắk Lắk · bình quân tuần"]');
  const values=c&&window.Chart?.getChart(c)?.data.datasets[0].data.filter(Number.isFinite);
  return values&&values.slice(0,22).join(',')==='97653,97493,98113,99013,101653,97520,96833,95153,95753,95013,91693,93373,89573,86913,87233,87453,86273,87833,86153,88073,86713,89353';
 });
 assert.equal(await page.locator('#domesticProductButtons [data-domestic-product="'+i+'"]').getAttribute('aria-pressed'),'true');
}
await product(1);assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),3);
assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Báo Quân đội nhân dân'));
await product(4);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Sầu riêng Ri6 loại B'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),41);
await page.waitForFunction(()=>['dạt','kém'].every((kind,i)=>{
 const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label').startsWith('Sầu riêng Ri6 hàng '+kind+' · ĐBSCL ·'));
 const ds=c&&window.Chart?.getChart(c)?.data.datasets;
 const expected=i?[17000]:[34000,35000];
 return ds?.length===expected.length&&ds.every((s,j)=>s.data.filter(Number.isFinite).join(',')===Array(27).fill(expected[j]).join(','));
}));
await page.waitForFunction(rows=>rows.every(([name,...values])=>{
 const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
 const ds=c&&window.Chart?.getChart(c)?.data.datasets;
 return ds?.length===values.length&&values.every((v,i)=>ds[i].data.filter(Number.isFinite).join(',')===v);
}),[
 ["Sầu riêng Ri6 loại A · Bình Phước · khoảng giá công bố","50000,47000,50000,40000,40000,42000,42000,42000,45000,45000","55000,52000,51000,42000,42000,45000,45000,45000,48000,48000"],
 ["Sầu riêng Ri6 loại A · Bình Phước · mức giá đơn công bố","52000,52000,52000"],
 ["Sầu riêng Ri6 loại B · Bình Phước · khoảng giá công bố","35000,32000,25000,25000,25000,30000,30000","40000,35000,30000,30000,30000,34000,34000"],
 ["Sầu riêng Ri6 loại B · Bình Phước · mức giá đơn công bố","37000,37000,37000,37000,27000,27000"],
 ["Sầu riêng Ri6 loại A · Tây Ninh · khoảng giá công bố","42000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,38000,38000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,36000,36000,36000,36000,36000,35000,35000,35000,35000","48000,48000,48000,45000,45000,45000,45000,45000,45000,45000,45000,45000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000"],
 ["Sầu riêng Ri6 loại A · Tây Ninh · mức giá đơn công bố","48000,50000,49000,49000,49000,47000,47000,47000,41000,42000,42000,42000,42000,41000,41000,41000,41000,41000,41000,41000"],
 ["Sầu riêng Ri6 loại B · Tây Ninh · mức giá đơn công bố","35000,35000,34000,34000,34000,34000,34000,34000,26000,23000,23000,23000,23000,27000,27000,27000,27000,27000,27000,27000"],
 ["Sầu riêng Ri6 loại A · Đắk Lắk · khoảng giá công bố","35000,38000,35000,35000,35000,38000,35000,35000,35000,35000,35000","38000,40000,40000,40000,40000,40000,36000,36000,40000,40000,40000"],
 ["Sầu riêng Ri6 loại A · Đắk Lắk · mức giá đơn công bố","35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000"],
 ["Sầu riêng Ri6 loại B · Đắk Lắk · khoảng giá công bố","20000,21000,20000,20000,20000,23000,20000,20000","28000,25000,25000,25000,25000,28000,21000,23000"],
 ["Sầu riêng Ri6 loại B · Đắk Lắk · mức giá đơn công bố","20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000"],
 ["Sầu riêng Ri6 loại A · Gia Lai · mức giá đơn công bố","35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000"],
 ["Sầu riêng Ri6 loại B · Gia Lai · mức giá đơn công bố","20000,20000,20000,20000,22000,22000,22000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000"],
 ["Sầu riêng Ri6 loại A · Đồng Nai · khoảng giá công bố","46000,48000,50000,50000,50000,40000,40000,41000,41000,45000,45000,40000,40000,40000,40000,41000,41000,41000,40000,40000,40000,40000,42000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,38000,38000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,35000,36000,36000,36000,36000,36000,35000,35000,35000,35000,37000,37000,37000,37000,37000,37000,37000,37000,37000,37000,37000,25000,25000,25000,25000,25000,25000,25000","50000,52000,52000,52000,52000,41000,41000,45000,45000,48000,48000,45000,45000,45000,45000,45000,45000,45000,42000,42000,42000,42000,48000,48000,48000,45000,45000,45000,45000,45000,45000,45000,45000,45000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,42000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,40000,35000,35000,35000,35000,35000,35000,35000"],
 ["Sầu riêng Ri6 loại A · Đồng Nai · mức giá đơn công bố","49000,41000"],
 ["Sầu riêng Ri6 loại B · Đồng Nai · khoảng giá công bố","35000,35000,35000,35000,35000,27000,27000,30000,30000,27000,27000,27000,27000,26000,26000,26000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,26000,26000,26000,26000,26000,25000,25000,25000,25000","37000,37000,37000,37000,37000,30000,30000,34000,34000,29000,30000,30000,30000,29000,29000,29000,38000,38000,38000,35000,35000,35000,35000,35000,35000,35000,35000,35000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000"],
 ["Sầu riêng Ri6 loại B · Đồng Nai · mức giá đơn công bố","35000,25000,25000,26000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,22000,22000,22000,22000,22000,22000,22000"],
 ["Sầu riêng Ri6 loại C · Đồng Nai · khoảng giá công bố","15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,16000,16000,16000,16000,16000,15000,15000,15000,15000","20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000,20000"],
 ["Sầu riêng Ri6 loại C · ĐBSCL · khoảng giá công bố","10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,10000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000","15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,15000,33000,33000,33000,33000,33000,33000,33000,33000,33000,33000,33000"],
 ["Sầu riêng Ri6 loại C · ĐBSCL · mức giá đơn công bố","27000,27000,30000,35000,35000,35000,35000,35000,35000,35000,35000,30000,30000,32000,32000,32000"]
]);
await page.waitForFunction(rows=>rows.every(([name,lo,hi])=>{
 const canvas=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
 const ds=canvas&&window.Chart?.getChart(canvas)?.data.datasets;
 return ds?.length===2&&[lo,hi].every((expected,i)=>ds[i].data.filter(Number.isFinite).join(',')===expected);
}),[
 ["Sầu riêng Ri6 xô · Tây Nam Bộ · khoảng giá theo bản tin","25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000","28000,28000,28000,28000,28000,28000,28000,28000,28000,28000,28000,28000,28000,28000,28000"],
 ["Sầu riêng Ri6 đẹp lựa · Tây Nam Bộ · khoảng giá theo bản tin","60000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000","65000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000"],
 ["Sầu riêng Ri6 xô · Đông Nam Bộ · khoảng giá theo bản tin","25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000","30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000"],
 ["Sầu riêng Ri6 đẹp lựa · Đông Nam Bộ · khoảng giá theo bản tin","55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000,55000","60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000,60000"],
 ["Sầu riêng Ri6 xô · Tây Nguyên · khoảng giá theo bản tin","25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000,25000","30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000,30000"],
 ["Sầu riêng Ri6 đẹp lựa · Tây Nguyên · khoảng giá theo bản tin","52000,52000,52000,52000,52000,52000,52000,52000,52000,52000,52000,52000,52000,52000,52000","54000,54000,54000,54000,54000,54000,54000,54000,54000,54000,54000,54000,54000,54000,54000"]
]);
 await page.waitForFunction(()=>['Đồng Tháp','TP. Cần Thơ'].every((place,i)=>{
  const c=document.querySelector('#domesticOfficialHistory canvas[aria-label="Sầu riêng Ri 6 loại đẹp · '+place+' · ước tính tuần theo bản tin"]');
  const ch=c&&window.Chart?.getChart(c);
  return ch?.data.datasets[0].data.filter(Number.isFinite).join(',')===['61667,60333,59333,69000,74333,86000,95667,94000,87667,90333,79667,79333,76667,49000,50000,52000,48667,48000,46000,44333','63000,62500,64000,64000,65000,70667,70000,70000,73000,78333,74000,75000,77000,65333,67333,51000,48667,50000,51667,50000'][i];
 }));
 await page.waitForFunction(()=>{const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label').includes('Ri6 loại đẹp · ĐBSCL · bình quân thu mua tháng'));const ch=c&&window.Chart?.getChart(c);return ch?.data.datasets[0].data.filter(v=>v!==null).join(',')==='88000,43300'&&ch.data.datasets[0].spanGaps===true;});assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Sầu riêng Ri6 loại xô'));
await product(7);assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Ớt vụ xuân'));assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),3);
await checkMonthlyPrices([["Ớt · phường Hạc Thành, Thanh Hóa · bán lẻ theo kg","82300,58500,40450,45450,42500,42500,45000,42500,48450,48450,50950,50950"]]);
for(const [i,label,count] of [[2,'Mủ nước cao su',3],[3,'Hạt điều tươi',6],[5,'Hạt ca cao xô',1],[6,'Mắc ca tươi',1]]){
 await product(i);
 await page.waitForFunction(label=>document.querySelector('#domesticOfficialHistory')?.textContent.includes(label),label);
 assert.equal(await page.locator('#domesticOfficialHistory canvas').count(),count);
 if(i===3)await page.waitForFunction(rows=>rows.every(([name,n,first,last,high])=>{
  const c=[...document.querySelectorAll('#domesticOfficialHistory canvas')].find(c=>c.getAttribute('aria-label')===name);
  const ds=c&&window.Chart?.getChart(c)?.data.datasets;
  const prices=ds?.[0].data.filter(Number.isFinite);
  return prices?.length===n&&prices[0]===first&&prices.at(-1)===last&&
    (high?ds[1]?.data.filter(Number.isFinite).filter(v=>v===high).length===n:ds.length===1);
 }),[["Hạt điều tươi · Đắk Lắk · mức giá công bố",138,27000,28000,null],["Hạt điều tươi · Đắk Lắk · khoảng giá công bố",80,25000,25000,30000],["Hạt điều tươi · Gia Lai · mức giá công bố",139,28400,29000,null],["Hạt điều tươi · Gia Lai · khoảng giá công bố",80,25000,25000,30000]]);
 if(i===2)await page.waitForFunction(()=>{const ch=window.Chart?.getChart(document.querySelector('#domesticOfficialHistory canvas'));return ch?.data.datasets[0].data.filter(v=>v!==null).length===219&&ch.data.datasets[0].data.filter(v=>v!==null).at(-1)===540&&ch.data.datasets[0].data.includes(null);});
 assert.ok((await page.locator('#domesticOfficialHistory').innerText()).includes('Sở Công Thương Đắk Lắk'));
}
await product(5);assert.ok(await page.locator('#domesticCommodityFrame').isHidden());
assert.ok((await page.locator('#domesticAgriHistory').innerText()).includes('Hạt ca cao xô'));
await page.setViewportSize({width:390,height:844});
const within=await page.locator('#domesticProductButtons').evaluate(n=>n.scrollWidth<=n.clientWidth+1);
assert.ok(within,'product controls do not overflow on mobile');
await page.setViewportSize({width:1440,height:1000});
await product(0);
for(const selector of ['.commodity-global-column','.global-reference-panel','#globalCommodityReference','#globalCommodityReferenceStatus','#globalReferenceOfficialSource','#globalReferenceRelease','#globalOnlineQuotes','#globalOnlineQuotesStatus','[data-global-reference-group]'])assert.equal(await page.locator(selector).count(),0,selector+' removed');
assert.equal(await page.getByRole('heading',{name:'Giá hàng hóa thế giới · trực tuyến / theo tháng',exact:true}).count(),0);
assert.equal(await page.locator('#forexOnlineQuotes').count(),1);
assert.equal(await page.locator('#forexOnlineQuotesStatus').count(),1);
assert.equal(await page.locator('#domesticCommodityHistory').count(),1);
await page.screenshot({path:'mbb-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('MBB browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'mbb-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
