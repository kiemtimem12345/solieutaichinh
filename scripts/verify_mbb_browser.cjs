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
for(const id of ["propertyDataTable","retailDataTable","exportsDataTable","importsDataTable","cpiDataTable","tang-truong-tin-dung","creditGrowthContent","creditGrowthUpdated","globalCommodityReference","domesticCommodityFrame","nguon","stockActualChartGrid"])assert.equal(await page.locator('#'+id).count(),1,id+' retained');

await page.locator('#stockSymbol').selectOption('MBB');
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
const titles=await page.locator('#stockActualChartGrid h3').allTextContents();
assert.ok(titles.some(t=>t.includes('ROA')));
assert.ok(titles.some(t=>t.includes('CHO VAY')||t.includes('THU NHẬP LÃI')));
await page.locator('#stockActualChartGroup').selectOption('valuation');
assert.ok(await page.locator('#stockActualChartGrid canvas').count()>0);
assert.ok((await page.locator('#stockActualChartGrid h3').allTextContents()).every(t=>/ROA|ROE|ĐỊNH GIÁ|GIÁ ĐÓNG CỬA/.test(t)));
await page.locator('#stockActualChartGroup').selectOption('all');
// Verify desktop/mobile stacked geometry without relying on third-party network responses.
for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 await page.setViewportSize(viewport);
 const layout=await page.evaluate(()=>{
  const a=document.querySelector('#hang-hoa .commodity-domestic-column'),b=document.querySelector('#hang-hoa .commodity-global-column');
  const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
  return {gap:y.top-x.bottom,left:Math.abs(x.left-y.left),width:Math.abs(x.width-y.width),header:getComputedStyle(a.querySelector('.commodity-column-title')).backgroundColor,frameWidth:a.querySelector('iframe').getBoundingClientRect().width};
 });
 assert.ok(layout.gap>=0&&layout.left<2&&layout.width<2,JSON.stringify(layout));
 assert.equal(layout.header,'rgb(244, 242, 255)');
 assert.ok(layout.frameWidth>0);
}
await page.setViewportSize({width:1440,height:1000});
const group=key=>page.locator('#hang-hoa [data-domestic-category="'+key+'"]').click();
const product=i=>page.locator('#domesticProductButtons [data-domestic-product="'+i+'"]').click();
const productCount=()=>page.locator('#domesticProductButtons button').count();
const assertEmbed=async slug=>{
 assert.ok(await page.locator('#domesticCommodityFrame').isVisible());
 assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-'+slug+'-hom-nay'));
 assert.ok(await page.locator('#domesticFoodReference').isHidden());
};
await group('metals');await assertEmbed('thep');assert.equal(await page.locator('#domesticCategoryLinks a').count(),3);
await group('energy');await assertEmbed('xang-dau');
await group('materials');await product(1);await assertEmbed('xi-mang');
assert.equal(await page.locator('#hang-hoa [data-domestic-category="overview"]').count(),0);
assert.equal(await page.locator('#hang-hoa [data-domestic-category]').count(),7);
await group('meat-seafood');
assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Chăn nuôi – thủy sản');
assert.equal(await productCount(),4);
for(const [i,slug] of [[0,'heo-hoi'],[1,'thit-trung'],[2,'thuy-san'],[3,'tom']]){
 await product(i);await assertEmbed(slug);
 assert.equal(await page.locator('#domesticShrimpRetail').isVisible(),i===3);
}
assert.ok((await page.locator('#domesticShrimpRetailFrame').getAttribute('src')).endsWith('/gia-thuy-san-hom-nay'));
await group('food');
assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Lương thực');
assert.equal(await productCount(),4);
await assertEmbed('lua-gao');await product(1);await assertEmbed('rau-cu');
await product(2);
assert.ok(await page.locator('#domesticCommodityFrame').isHidden());
assert.ok(await page.locator('#domesticFoodReference').isVisible());
await page.waitForFunction(()=>document.querySelector('#domesticFoodReferenceData')?.textContent.includes('508'));
assert.ok((await page.locator('#domesticFoodReference').innerText()).includes('Không dùng giá thế giới thay giá nội địa.'));
assert.ok((await page.locator('#domesticProductSource').getAttribute('href')).endsWith('/gia-dau-nanh-the-gioi'));
await product(3);assert.ok((await page.locator('#domesticProductSource').getAttribute('href')).endsWith('/gia-bap-ngo-the-gioi'));
assert.ok((await page.locator('#domesticFoodReferenceData').innerText()).includes('211,8'));
await product(0);await assertEmbed('lua-gao');
await group('fruit');assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Trái cây');
assert.equal(await productCount(),1);await assertEmbed('trai-cay');
await group('agriculture');assert.equal(await productCount(),5);
for(const [i,slug] of [[0,'ca-phe'],[1,'tieu'],[2,'cao-su'],[3,'hat-dieu'],[4,'sau-rieng']]){
 await product(i);await assertEmbed(slug);
 assert.equal(await page.locator('#domesticProductButtons [data-domestic-product="'+i+'"]').getAttribute('aria-pressed'),'true');
}
await page.setViewportSize({width:390,height:844});
const within=await page.locator('#domesticProductButtons').evaluate(n=>n.scrollWidth<=n.clientWidth+1);
assert.ok(within,'product controls do not overflow on mobile');
await page.setViewportSize({width:1440,height:1000});
await product(0);
await page.waitForFunction(()=>document.querySelectorAll('#globalCommodityReference tbody tr').length===29);
for(const [g,count,example] of [['metals',10,'Nickel'],['energy',8,'LNG Nhật Bản'],['materials',10,'Urê Đông Âu'],['meat-seafood',3,'Thịt bò'],['agriculture',29,'Cao su TSR20']]){
 await page.locator('[data-global-reference-group="'+g+'"]').click();
 assert.equal(await page.locator('#globalCommodityReference tbody tr').count(),count);
 assert.ok((await page.locator('#globalCommodityReference').innerText()).includes(example));
 assert.ok((await page.locator('#globalCommodityReference thead').innerText()).includes('11/2026'));
 assert.equal(await page.locator('[data-global-reference-group="'+g+'"]').getAttribute('aria-pressed'),'true');
}
assert.ok((await page.locator('#globalReferenceRelease').innerText()).includes('bình quân tháng'));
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
