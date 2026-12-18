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
await page.locator('#stockSymbol').selectOption('HCM');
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
 await check(/^Tổng cộng tài sản$/i,43044446.170256);
 await page.locator('[data-statement="income"]').click();
 await check(/^Tổng doanh thu hoạt động theo BCTC CTCK$/i,1243579.931949);
 await check(/^Lợi nhuận trước thuế$/i,371159.250907);
 await check(/^Lợi nhuận sau thuế$/i,297221.679516);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 assert.equal(await cell(labels[0],'Q3/2026'),'—','CFO must remain withheld');
 await check(labels[1],-11488.661688);
 await check(labels[2],-4069644.995473);
 assert.equal(await page.locator('#stockTableBody .statement-analytical-bridge').count(),6);
 const section=page.locator('#stockTableBody tr.statement-section td').filter({hasText:/phân tích, không phải CFO theo BCTC Q3/i});
 assert.equal(await section.count(),1);
 assert.ok(await section.isVisible(),'analytical disclaimer must be visible');
 assert.match((await section.innerText()).replace(/\s+/g,' '),/phân tích, không phải CFO theo BCTC Q3/i);
 await check(/^CFO quy đổi \(phân tích\)$/,5689074.881487);
 await check(/^Biến động số dư quy đổi \(phân tích\)$/,1607941.224326);
 await check(/^Số dư đầu quý quy đổi \(phân tích\)$/,2202388.683249);
 await check(/^Số dư cuối quý quy đổi \(không phải tiền và tương đương tiền chính thức\)$/,3810329.907575);
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 assert.equal(await page.locator('#stockTableBody .statement-analytical-bridge').count(),0);
 for(const [i,n] of [10118897.707838,-16803.923776,-9297518.581534].entries())await check(labels[i],n);
 for(const [label,n] of [[labels[0],4054514.912070],[labels[1],-5315.262088],[labels[2],-5227873.586061],[/^Lưu chuyển tiền thuần trong kỳ$/,-1178673.936079],[/^Tiền và tương đương tiền đầu kỳ$/,3381062.619328],[/^Tiền và tương đương tiền cuối kỳ$/,2202388.683249]]){
  const raw=await cell(label,'Q2/2026');assert.notEqual(raw,'—',String(label));assert.ok(Math.abs(number(raw)-n/scale)<=tol,String(label)+': '+raw);
 }
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 assert.equal(await cell(labels[0],'Q2/2026'),'—');
 assert.equal(await cell(/^Lưu chuyển tiền thuần trong kỳ$/,'Q2/2026'),'—');
 await page.locator('[data-statement="ratios"]').click();
 assert.match(await cell(/^P\/B/i,'Q3/2026'),/^1\.77 lần \(theo vốn đã ghi nhận\)$/);
 for(const [label,n] of [[/^ROA \(%\)$/i,2.82],[/^ROE \(%\)$/i,8.16]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
const expectedPB=[['Q1/2025','2.14'],['Q2/2025','1.51'],['Q3/2025','1.81'],['Q4/2025','1.66'],['Q1/2026','1.70'],['Q2/2026','2.01'],['Q3/2026','1.77']];
for(const [period,pb] of expectedPB){
 assert.ok((await page.locator('#stockStatementHead').innerText()).includes(period),period+' missing from standalone scope');
 const raw=await cell(/^P\/B/i,period);
 assert.equal(raw,pb+' lần'+(period==='Q3/2026'?' (theo vốn đã ghi nhận)':''),period);
}
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
assert.ok(!(await page.locator('#stockStatementHead').innerText()).includes('Q1/2025'),'historical standalone reports must not be labelled consolidated');
await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
assert.equal(await page.locator('#stockTableBody .statement-analytical-bridge').count(),6);
await page.locator('#stockReportBasis').selectOption('consolidated');
assert.equal(await page.locator('#stockTableBody .statement-analytical-bridge').count(),0);
await page.locator('#stockReportBasis').selectOption('separate');
assert.equal(await page.locator('#stockTableBody .statement-analytical-bridge').count(),6);
await page.screenshot({path:'hcm-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('HCM browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'hcm-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
