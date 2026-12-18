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
await page.locator('#stockSymbol').selectOption('GAS');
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
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
const number=s=>Number(s.replace(/,/g,''));
for(const [i,n] of [5615.3,-2320.8,1233.3].entries())assert.equal(number(await cell(labels[i],'Q3/2026')),n);
const adjustment=/^Điều chỉnh cơ sở trình bày/;
assert.ok(Math.abs(number(await cell(adjustment,'Q3/2026')))<0.1);
await page.locator('#stockUnit').selectOption('million');
assert.ok(Math.abs(number(await cell(adjustment,'Q3/2026'))+15.096987)<0.51);
await page.screenshot({path:'gas-quarter-browser.png',fullPage:true});
await page.locator('#stockCashflowBasis').selectOption('ytd');
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:adjustment}).count(),0);
await page.locator('#stockUnit').selectOption('billion');
assert.equal(number(await cell(labels[0],'Q3/2026')),12070.7);
await page.locator('#stockReportBasis').selectOption('separate');
assert.equal(number(await cell(labels[0],'Q3/2026')),11306.1);
await page.locator('#stockCashflowBasis').selectOption('quarter');
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [i,v] of [5233451.773013,-2106028.507165,1569409.443027].entries())assert.ok(Math.abs(number(await cell(labels[i],'Q3/2026'))-v/scale)<=tol,labels[i]);
 assert.ok(Math.abs(number(await cell(/^Tiền và tương đương tiền cuối kỳ$/i,'Q3/2026'))-13407987.830913/scale)<=tol);
}
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:adjustment}).count(),0);
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of Object.entries({'Q1/2025':2.48,'Q2/2025':2.36,'Q3/2025':2.24,'Q4/2025':2.64,'Q1/2026':2.73,'Q2/2026':2.72,'Q3/2026':2.7})){
 const raw=await cell(/^P\/B \(lần\)$/i,period);
 assert.equal(parseFloat(raw.replace(/,/g,'')),pb,period+': '+raw);
}

const expectedRatios={'Q1/2025':[13.49,17.56],'Q2/2025':[22.54,28.90],'Q3/2025':[11.45,15.47],'Q4/2025':[5.92,8.28],'Q1/2026':[12.85,17.33],'Q2/2026':[24.60,34.20],'Q3/2026':[17.58,25.23]};
const percent=s=>{assert.match(s,/^-?[\d,]+(?:\.\d+)?%$/);return Number(s.slice(0,-1).replace(/,/g,''));};
for(const unit of ['billion','million']){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [period,pair] of Object.entries(expectedRatios)){
  for(const [i,label] of [/^ROA \(%\)$/i,/^ROE \(%\)$/i].entries()){
   const raw=await cell(label,period);
   assert.ok(Math.abs(percent(raw)-pair[i])<=0.0500001,period+' '+label+': '+raw);
  }
 }
}
await page.locator('#stockReportBasis').selectOption('separate');
assert.equal(await cell(/^P\/B \(lần\)$/i,'Q3/2026'),'—');
for(const [label,v] of [[/^ROA \(%\)$/i,18.33],[/^ROE \(%\)$/i,25.67]])assert.ok(Math.abs(percent(await cell(label,'Q3/2026'))-v)<=0.0500001);
console.log('GAS consolidated ratios preserved; parent Q3 cash and ratios verified in both units');
assert.deepEqual(errors,[]);
console.log('GAS browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'gas-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
