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
await page.locator('#stockSymbol').selectOption('ACB');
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
await page.locator('#stockUnit').selectOption('million');
await page.locator('[data-statement="cashflow"]').click();
const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,/^Lưu chuyển tiền thuần trong kỳ$/,/^Ảnh hưởng thay đổi tỷ giá ngoại tệ$/];
await page.locator('#stockCashflowBasis').selectOption('ytd');
for(const [i,n] of [-42374834,-587848,-3595660,-46558342,-122407].entries())assert.equal(number(await cell(labels[i],'Q2/2026')),n);
await page.locator('#stockCashflowBasis').selectOption('quarter');
for(const [i,n] of [-21438814,-336492,0,-21775306,-89055].entries())assert.equal(number(await cell(labels[i],'Q1/2026')),n);
for(const [i,n] of [-20936020,-251356,-3595660,-24783036,-33352].entries())assert.equal(number(await cell(labels[i],'Q2/2026')),n);
for(const [i,n] of [-3317232,-393464,330000,-3380696].entries())assert.equal(number(await cell(labels[i],'Q3/2026')),n);
await page.screenshot({path:'acb-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('ACB browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'acb-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
