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
await page.locator('#hang-hoa [data-domestic-category="metals"]').click();
assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-thep-hom-nay'));
assert.equal(await page.locator('#domesticCategoryLinks a').count(),3);
await page.locator('#hang-hoa [data-domestic-category="energy"]').click();
assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-xang-dau-hom-nay'));
await page.locator('#hang-hoa [data-domestic-category="materials"]').click();
await page.locator('#domesticProductSelect').selectOption('1');
assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-xi-mang-hom-nay'));
assert.equal(await page.locator('#hang-hoa [data-domestic-category="overview"]').count(),0);
assert.equal(await page.locator('#hang-hoa [data-domestic-category]').count(),6);
await page.locator('#hang-hoa [data-domestic-category="meat-seafood"]').click();
assert.equal(await page.locator('#domesticCategoryTitle').textContent(),'Chăn nuôi – thủy sản');
assert.equal(await page.locator('#domesticProductSelect option').count(),4);
for(const [value,slug] of [['0','heo-hoi'],['1','thit-trung'],['2','thuy-san'],['3','tom']]){
 await page.locator('#domesticProductSelect').selectOption(value);
 assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-'+slug+'-hom-nay'));
}
await page.locator('#hang-hoa [data-domestic-category="other"]').click();
assert.equal(await page.locator('#domesticProductSelect option').count(),2);
for(const [value,slug] of [['0','trai-cay'],['1','rau-cu']]){
 await page.locator('#domesticProductSelect').selectOption(value);
 assert.ok((await page.locator('#domesticCommodityFrame').getAttribute('src')).endsWith('/gia-'+slug+'-hom-nay'));
}
await page.locator('#hang-hoa [data-domestic-category="agriculture"]').click();
assert.equal(await page.locator('#domesticProductSelect option').count(),6);
await page.locator('#domesticProductSelect').selectOption('1');
assert.ok((await page.locator('#domesticProductSource').getAttribute('href')).endsWith('/gia-tieu-hom-nay'));
await page.locator('#domesticProductSelect').selectOption('0');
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
