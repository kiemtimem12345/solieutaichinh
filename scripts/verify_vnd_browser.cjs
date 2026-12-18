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
await page.locator('#stockSymbol').selectOption('VND');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
const number=s=>Number(s.replace(/,/g,''));
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 const check=async(label,expected)=>{const raw=await cell(label,'Q3/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-expected/scale)<=tol,label+': '+raw);};
 await page.locator('[data-statement="balance"]').click();
 await check(/^Tổng cộng tài sản$/i,45635930.816558);
 await page.locator('[data-statement="income"]').click();
 await check(/^Tổng doanh thu hoạt động theo BCTC CTCK$/i,1714820.453789);
 await check(/^Lợi nhuận trước thuế$/i,412083.742516);
 await check(/^Lợi nhuận sau thuế$/i,329458.120320);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [3756508.365596,-10556.137500,-3877021.808453].entries())await check(labels[i],n);
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 for(const [i,n] of [7058437.311621,-30232.163138,-7455683.394937].entries())await check(labels[i],n);
 await page.locator('[data-statement="ratios"]').click();
 assert.equal(await cell(/^P\/B/i,'Q3/2026'),'0.97 lần');
 for(const [label,n] of [[/^ROA \(%\)$/i,2.76],[/^ROE \(%\)$/i,6.10]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
for(const [period,pb] of [['Q1/2025','1.16'],['Q2/2025','1.33'],['Q3/2025','1.66'],['Q4/2025','1.42'],['Q1/2026','1.12'],['Q2/2026','1.26'],['Q3/2026','0.97']]) assert.equal(await cell(/^P\/B/i,period),pb+' lần',period);
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
for(const [period,cfo,cfi,cff] of [['Q1/2025',-5202619.65,-3574.92098,5302391.340212],['Q2/2025',2577113.84326,31864.9919,-1999415.997046],['Q3/2025',-6175347.628644,40844.407399,5149531.442915],['Q4/2025',4365661.37485,-6107.660735,-3339389.756501],['Q1/2026',4085585.548712,-7782.775224,-4273866.259074],['Q2/2026',-783656.602687,-11893.250414,695204.67259]]){
 for(const [label,n] of [[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,cfo],[/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,cfi],[/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,cff]]){
  const raw=await cell(label,period);assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-n)<=0.501,period+' '+raw);
 }
}
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'vnd-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('VND browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'vnd-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
