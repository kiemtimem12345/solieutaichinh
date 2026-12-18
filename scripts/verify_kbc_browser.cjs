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
await page.locator('#stockSymbol').selectOption('KBC');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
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
 const check=async(label,expected,period='Q3/2026')=>{const raw=await cell(label,period);assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-expected/scale)<=tol,label+': '+raw);};
 await page.locator('[data-statement="balance"]').click();
 await check(/^Tổng cộng tài sản$/i,76673779.293752);
 await check(/^Hàng tồn kho$/i,35415364.824228);
 for(const [period,assets,inventory] of [['Q1/2026',71803161.764011,29521066.384305],['Q2/2026',74100767.529248,33357372.912391]]){
  await check(/^Tổng cộng tài sản$/i,assets,period);
  await check(/^Hàng tồn kho$/i,inventory,period);
 }
 await page.locator('[data-statement="income"]').click();
 await check(/^Doanh thu thuần$/i,3187288.759647);
 await check(/^Lợi nhuận gộp$/i,1722680.787634);
 await check(/^Lợi nhuận trước thuế$/i,1220726.477430);
 await check(/^Lợi nhuận sau thuế$/i,937236.264331);
 await check(/^Doanh thu thuần$/i,1335907.334634,'Q1/2026');
 await check(/^Lợi nhuận sau thuế$/i,234256.566861,'Q1/2026');
 await check(/^Doanh thu thuần$/i,588716.738307,'Q2/2026');
 await check(/^Lợi nhuận sau thuế$/i,34489.624003,'Q2/2026');
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [-29874.137738,-827965.641798,480087.641858].entries())await check(labels[i],n);
 await check(/^Tiền và tương đương tiền cuối kỳ$/i,5144490.879058);
 await check(/^CFO — tự lập$/i,2715.475608);
 await check(/^CFI — tự lập$/i,-837698.632931);
 await check(/^CFF — tự lập$/i,457033.019645);
 await check(/^Mã 22: Thu thanh lý tài sản — tự lập$/i,0);
 await check(/^Mã 25: Chi đầu tư góp vốn — tự lập$/i,0);
 await check(/^Tiền đầu quý — tự lập$/i,5522441.016736);
 await check(/^Tiền cuối quý — tự lập$/i,5144490.879058);
 assert.equal(await cell(/^CFO — tự lập$/i,'Q2/2026'),'—');
 for(const [period,values] of [['Q1/2026',[-2913286.566406,-67715.869658,1543150.634639]],['Q2/2026',[-4355355.312159,390012.231333,2557101.346964]]])for(const [i,n] of values.entries())await check(labels[i],n,period);
 await check(/^Tiền và tương đương tiền cuối kỳ$/i,6930682.750598,'Q1/2026');
 await check(/^Tiền và tương đương tiền đầu kỳ$/i,6930682.750598,'Q2/2026');
 assert.equal(await cell(/^Chi đầu tư tài sản cố định$/i,'Q2/2026'),'—');
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:/^CFO — tự lập$/i}).count(),0);
 for(const [i,n] of [-7265926.402957,-515402.271256,4557285.001248].entries())await check(labels[i],n);
 for(const [i,n] of [-7268641.878565,322296.361675,4100251.981603].entries())await check(labels[i],n,'Q2/2026');
 await check(/^Tiền và tương đương tiền đầu kỳ$/i,8368534.552023,'Q2/2026');
 await check(/^Chi đầu tư tài sản cố định$/i,-162262.213291,'Q2/2026');
 await page.locator('[data-statement="ratios"]').click();
 for(const [label,n] of [[/^ROA \(%\)$/i,4.97],[/^ROE \(%\)$/i,13.66]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'kbc-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('KBC browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'kbc-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
