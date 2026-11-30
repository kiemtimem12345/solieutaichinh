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
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:adjustment}).count(),0);
assert.deepEqual(errors,[]);
console.log('GAS browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'gas-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
